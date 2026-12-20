import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import pg from 'pg';

const { Client } = pg;

function loadEnv() {
    const envLocalPath = path.resolve(process.cwd(), '.env.local');
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envLocalPath)) {
        dotenv.config({ path: envLocalPath, override: true });
    } else {
        dotenv.config({ path: envPath });
    }
}

function getConnectionString() {
    const raw = (process.env.DIRECT_URL || process.env.DATABASE_URL || '').trim();
    if (!raw) {
        throw new Error('DIRECT_URL atau DATABASE_URL belum dikonfigurasi di .env');
    }
    return raw.replace(/[?&]pgbouncer=true/g, '');
}

async function main() {
    const args = process.argv.slice(2);
    const confirm = args.includes('--confirm');
    const backupFileArg = args.find((arg) => !arg.startsWith('--'));

    if (!backupFileArg) {
        console.error('Usage: node scripts/db-restore.mjs <path-to-backup.json> --confirm');
        process.exit(1);
    }

    if (!confirm) {
        console.error('PERINGATAN: Restore akan menimpa seluruh data tabel saat ini.');
        console.error(`Tambahkan flag --confirm untuk melanjutkan:`);
        console.error(`  node scripts/db-restore.mjs ${backupFileArg} --confirm`);
        process.exit(1);
    }

    const backupPath = path.resolve(process.cwd(), backupFileArg);
    if (!fs.existsSync(backupPath)) {
        throw new Error(`File backup tidak ditemukan: ${backupPath}`);
    }

    const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    if (!backup || !Array.isArray(backup.tableOrder) || !backup.tables) {
        throw new Error('Format file backup tidak valid');
    }

    loadEnv();
    const connectionString = getConnectionString();
    const isRemote = !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1');

    const client = new Client({
        connectionString,
        ssl: isRemote ? { rejectUnauthorized: false } : undefined,
        connectionTimeoutMillis: 15000,
    });

    await client.connect();
    try {
        await client.query('BEGIN');

        const quotedTables = backup.tableOrder.map((t) => `"public"."${t}"`).join(', ');
        if (quotedTables) {
            await client.query(`TRUNCATE TABLE ${quotedTables} CASCADE`);
        }

        const restoredCounts = {};

        for (const table of backup.tableOrder) {
            const tableData = backup.tables[table];
            if (!tableData || !Array.isArray(tableData.rows) || tableData.rows.length === 0) {
                restoredCounts[table] = 0;
                continue;
            }

            const columns = tableData.columns.map((c) => c.name);
            const colList = columns.map((c) => `"${c}"`).join(', ');
            const BATCH_SIZE = 100;

            for (let i = 0; i < tableData.rows.length; i += BATCH_SIZE) {
                const batch = tableData.rows.slice(i, i + BATCH_SIZE);
                const values = [];
                const placeholders = batch.map((row, rowIdx) => {
                    const rowPlaceholders = columns.map((col, colIdx) => {
                        values.push(row[col] ?? null);
                        return `$${rowIdx * columns.length + colIdx + 1}`;
                    });
                    return `(${rowPlaceholders.join(', ')})`;
                });

                await client.query(
                    `INSERT INTO "public"."${table}" (${colList}) VALUES ${placeholders.join(', ')}`,
                    values,
                );
            }

            const countRes = await client.query(`SELECT COUNT(*)::int AS count FROM "public"."${table}"`);
            const actualCount = countRes.rows[0].count;
            if (actualCount !== tableData.rows.length) {
                throw new Error(`Mismatch count pada tabel ${table}: expected ${tableData.rows.length}, got ${actualCount}`);
            }
            restoredCounts[table] = actualCount;
        }

        await client.query('COMMIT');
        console.log('Restore berhasil! Jumlah baris dipulihkan:');
        console.log(JSON.stringify(restoredCounts, null, 2));
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        await client.end();
    }
}

main().catch((err) => {
    console.error('Restore failed (rolled back):', err instanceof Error ? err.message : err);
    process.exit(1);
});
