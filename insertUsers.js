require('dotenv').config();
const sql = require('mssql');

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

const usersToInsert = [
    {
        id: 'u-admin-01',
        name: 'Admin',
        email: 'admin@toquiz.vn',
        password: 'admin123',
        role: 'admin',
        plan_name: 'vip',
        expired_at: null,
        avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=admin&backgroundColor=b6e3f4',
        banned: 0,
        ordersUsed: 0
    },
    {
        id: 'u-vip-01',
        name: 'VIP User',
        email: 'vip@toquiz.vn',
        password: 'user123',
        role: 'user',
        plan_name: '3_months',
        expired_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // Hết hạn sau 90 ngày
        avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=vip&backgroundColor=c0aede',
        banned: 0,
        ordersUsed: 0
    },
    {
        id: 'u-free-01',
        name: 'Free User',
        email: 'free@toquiz.vn',
        password: 'user123',
        role: 'user',
        plan_name: null,
        expired_at: null,
        avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=free&backgroundColor=ffdfbf',
        banned: 0,
        ordersUsed: 0
    }
];

async function seedUsers() {
    try {
        console.log('⏳ Đang kết nối tới SQL Server...');
        let pool = await sql.connect(dbConfig);
        console.log('✅ Kết nối SQL Server thành công.');

        console.log('⏳ Đang dọn dẹp dữ liệu Users cũ...');
        await pool.request().query('DELETE FROM Users');

        console.log(`⏳ Đang tiến hành Insert 3 Users vào Database...`);
        let count = 0;

        for (let u of usersToInsert) {
            await pool.request()
                .input('id', sql.NVarChar(50), u.id)
                .input('name', sql.NVarChar(100), u.name)
                .input('email', sql.NVarChar(200), u.email)
                .input('password', sql.NVarChar(255), u.password)
                .input('role', sql.NVarChar(20), u.role)
                .input('plan_name', sql.NVarChar(20), u.plan_name)
                .input('expired_at', sql.DateTime, u.expired_at)
                .input('avatar', sql.NVarChar(sql.MAX), u.avatar)
                .input('banned', sql.Bit, u.banned)
                .input('ordersUsed', sql.Int, u.ordersUsed)
                .query(`
                    INSERT INTO Users (id, name, email, password, role, plan_name, expired_at, avatar, banned, ordersUsed)
                    VALUES (@id, @name, @email, @password, @role, @plan_name, @expired_at, @avatar, @banned, @ordersUsed)
                `);
            count++;
        }

        console.log(`🎉 HOÀN THÀNH! Đã Insert thành công ${count} tài khoản vào SQL Server!`);

    } catch (err) {
        console.error('❌ Có lỗi xảy ra:', err);
    } finally {
        process.exit(0);
    }
}

seedUsers();
