import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import pg from 'pg';

const { Client, types } = pg;

// Preserve exact PostgreSQL string representations to avoid timezone/precision drift
types.setTypeParser(1082, (val) => val); // date
types.setTypeParser(1114, (val) => val); // timestamp without time zone
types.setTypeParser(1184, (val) => val); // timestamp with time zone
types.setTypeParser(114, (val) => val);  // json
types.setTypeParser(3802, (val) => val); // jsonb

const PREFERRED_ORDER = [
    'users',
    'settings',
    'customers',
    'meter_readings',
    'bills',
    'bill_items',
    'payments',
    'payment_proofs',
    'magic_link_tokens',
    'audit_logs',
];

function loadEnv() {
    const envLocalPath = path.resolve(process.cwd(), '.env.local');
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envLocalPath)) {
        dotenv.config({ path: envLocalPath, override: true });
        return '.env.local';
    }
    dotenv.config({ path: envPath });
    return '.env';
}

function getConnectionString() {
    const raw = (process.env.DIRECT_URL || process.env.DATABASE_URL || '').trim();
    if (!raw) {
        throw new Error('DIRECT_URL atau DATABASE_URL belum dikonfigurasi di .env');
    }
    return raw.replace(/[?&]pgbouncer=true/g, '');
}

function formatTimestamp(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

async function main() {
    const envFile = loadEnv();
    const connectionString = getConnectionString();
    const isRemote = !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1');

    const client = new Client({
        connectionString,
        ssl: isRemote ? { rejectUnauthorized: false } : undefined,
        connectionTimeoutMillis: 15000,
    });

    await client.connect();
    try {
        const tablesRes = await client.query(`
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
              AND table_type = 'BASE TABLE'
              AND table_name <> '_prisma_migrations'
            ORDER BY table_name
        `);

        const discovered = tablesRes.rows.map((r) => r.table_name);
        const orderedTables = [
            ...PREFERRED_ORDER.filter((t) => discovered.includes(t)),
            ...discovered.filter((t) => !PREFERRED_ORDER.includes(t)),
        ];

        const tablesData = {};
        const summary = {};

        for (const table of orderedTables) {
            const colsRes = await client.query(
                `
                SELECT column_name, udt_name
                FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = $1
                ORDER BY ordinal_position
                `,
                [table],
            );
            const columns = colsRes.rows.map((r) => ({
                name: r.column_name,
                udt: r.udt_name,
            }));

            const dataRes = await client.query(`SELECT * FROM "public"."${table}"`);
            tablesData[table] = {
                columns,
                rows: dataRes.rows,
            };
            summary[table] = dataRes.rows.length;
        }

        const now = new Date();
        const backupDir = path.resolve(process.cwd(), 'backups');
        fs.mkdirSync(backupDir, { recursive: true });

        const fileName = `db-backup-${formatTimestamp(now)}.json`;
        const filePath = path.join(backupDir, fileName);

        const payload = {
            version: 1,
            createdAt: now.toISOString(),
            envFile,
            tableOrder: orderedTables,
            rowCounts: summary,
            tables: tablesData,
        };

        fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
        const stats = fs.statSync(filePath);

        console.log(JSON.stringify({
            success: true,
            filePath,
            sizeBytes: stats.size,
            rowCounts: summary,
        }, null, 2));
    } finally {
        await client.end();
    }
}

main().catch((err) => {
    console.error('Backup failed:', err instanceof Error ? err.message : err);
    process.exit(1);
});
