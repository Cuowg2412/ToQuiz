require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sql = require('mssql');

const app = express();
app.use(cors());
app.use(express.json());

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: false, // For local development
        trustServerCertificate: true
    }
};

let pool;
async function connectDB() {
    try {
        pool = await sql.connect(dbConfig);
        console.log('✅ Connected to SQL Server');
    } catch (err) {
        console.error('❌ Failed to connect to SQL Server', err);
    }
}
connectDB();

// --- Auth Routes ---
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await pool.request()
            .input('email', sql.NVarChar(200), email)
            .input('password', sql.NVarChar(255), password)
            .query('SELECT * FROM Users WHERE email = @email AND password = @password');
            
        if (result.recordset.length === 0) {
            return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
        }
        
        const user = result.recordset[0];
        if (user.banned) {
            return res.status(403).json({ error: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin.' });
        }

        // Tạo Session ID và cập nhật vào Database
        const sessionId = require('crypto').randomUUID();
        await pool.request()
            .input('id', sql.NVarChar(50), user.id)
            .input('sessionId', sql.NVarChar(100), sessionId)
            .query('UPDATE Users SET sessionId = @sessionId WHERE id = @id');
            
        user.sessionId = sessionId;
        // Fix column names
        user.plan = user.plan_name;

        res.json({ user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        // Kiểm tra xem email đã tồn tại chưa
        const checkResult = await pool.request()
            .input('email', sql.NVarChar(200), email)
            .query('SELECT id FROM Users WHERE email = @email');
            
        if (checkResult.recordset.length > 0) {
            return res.status(400).json({ error: 'Email này đã được sử dụng.' });
        }
        
        // Tạo user mới
        const id = `u-${Date.now()}`;
        const avatar = `https://api.dicebear.com/9.x/avataaars/svg?seed=${name.replace(/\s+/g, '')}&backgroundColor=ffdfbf`;
        
        await pool.request()
            .input('id', sql.NVarChar(50), id)
            .input('name', sql.NVarChar(100), name)
            .input('email', sql.NVarChar(200), email)
            .input('password', sql.NVarChar(255), password)
            .input('role', sql.NVarChar(20), 'user')
            .input('plan_name', sql.NVarChar(20), null)
            .input('expired_at', sql.DateTime, null)
            .input('avatar', sql.NVarChar(sql.MAX), avatar)
            .input('banned', sql.Bit, 0)
            .input('ordersUsed', sql.Int, 0)
            .query(`
                INSERT INTO Users (id, name, email, password, role, plan_name, expired_at, avatar, banned, ordersUsed)
                VALUES (@id, @name, @email, @password, @role, @plan_name, @expired_at, @avatar, @banned, @ordersUsed)
            `);
            
        res.json({ success: true, message: 'Đăng ký thành công.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- User Check Session Route ---
app.get('/api/users/:id', async (req, res) => {
    try {
        const result = await pool.request()
            .input('id', sql.NVarChar(50), req.params.id)
            .query('SELECT * FROM Users WHERE id = @id');
        if (result.recordset.length > 0) {
            const user = result.recordset[0];
            user.plan = user.plan_name;
            res.json(user);
        } else {
            res.status(404).json({ error: 'User not found' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/users', async (req, res) => {
    try {
        const result = await pool.request().query('SELECT * FROM Users');
        const users = result.recordset.map(u => ({...u, plan: u.plan_name}));
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/users/:id', async (req, res) => {
    try {
        const { plan, expired_at, banned } = req.body;
        // Only update specific fields for admin panel
        await pool.request()
            .input('id', sql.NVarChar(50), req.params.id)
            .input('plan_name', sql.NVarChar(20), plan)
            .input('expired_at', sql.DateTime, expired_at ? new Date(expired_at) : null)
            .input('banned', sql.Bit, banned ? 1 : 0)
            .query('UPDATE Users SET plan_name = @plan_name, expired_at = @expired_at, banned = @banned WHERE id = @id');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Quizzes Routes ---
app.get('/api/quizzes', async (req, res) => {
    try {
        const result = await pool.request().query('SELECT * FROM Quizzes ORDER BY createdAt DESC');
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/quizzes', async (req, res) => {
    try {
        const q = req.body;
        const id = `qz-${Date.now()}`;
        await pool.request()
            .input('id', sql.NVarChar(50), id)
            .input('title', sql.NVarChar(255), q.title)
            .input('description', sql.NVarChar(sql.MAX), q.description)
            .input('image', sql.NVarChar(sql.MAX), q.image)
            .input('platform', sql.NVarChar(50), q.platform)
            .input('category', sql.NVarChar(100), q.category)
            .input('difficulty', sql.NVarChar(50), q.difficulty)
            .input('questions', sql.Int, q.questions)
            .input('url', sql.NVarChar(sql.MAX), q.url)
            .input('active', sql.Bit, q.active)
            .input('visibility', sql.NVarChar(20), q.visibility)
            .query(`
                INSERT INTO Quizzes (id, title, description, image, platform, category, difficulty, questions, url, active, visibility)
                VALUES (@id, @title, @description, @image, @platform, @category, @difficulty, @questions, @url, @active, @visibility)
            `);
        res.json({ success: true, id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/quizzes/:id', async (req, res) => {
    try {
        const q = req.body;
        await pool.request()
            .input('id', sql.NVarChar(50), req.params.id)
            .input('title', sql.NVarChar(255), q.title)
            .input('description', sql.NVarChar(sql.MAX), q.description)
            .input('image', sql.NVarChar(sql.MAX), q.image)
            .input('platform', sql.NVarChar(50), q.platform)
            .input('category', sql.NVarChar(100), q.category)
            .input('difficulty', sql.NVarChar(50), q.difficulty)
            .input('questions', sql.Int, q.questions)
            .input('url', sql.NVarChar(sql.MAX), q.url)
            .input('active', sql.Bit, q.active)
            .input('visibility', sql.NVarChar(20), q.visibility)
            .query(`
                UPDATE Quizzes 
                SET title=@title, description=@description, image=@image, platform=@platform, category=@category, 
                    difficulty=@difficulty, questions=@questions, url=@url, active=@active, visibility=@visibility
                WHERE id = @id
            `);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/quizzes/:id', async (req, res) => {
    try {
        await pool.request()
            .input('id', sql.NVarChar(50), req.params.id)
            .query('DELETE FROM Quizzes WHERE id = @id');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Orders Routes ---
app.get('/api/orders', async (req, res) => {
    try {
        const result = await pool.request().query('SELECT * FROM Orders ORDER BY createdAt DESC');
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders', async (req, res) => {
    try {
        const o = req.body;
        const id = `ord-${Date.now()}`;
        await pool.request()
            .input('id', sql.NVarChar(50), id)
            .input('userId', sql.NVarChar(50), o.userId)
            .input('userName', sql.NVarChar(100), o.userName)
            .input('userAvatar', sql.NVarChar(sql.MAX), o.userAvatar)
            .input('quizTitle', sql.NVarChar(255), o.quizTitle)
            .input('description', sql.NVarChar(sql.MAX), o.description)
            .input('status', sql.NVarChar(20), 'pending')
            .query(`
                INSERT INTO Orders (id, userId, userName, userAvatar, quizTitle, description, status)
                VALUES (@id, @userId, @userName, @userAvatar, @quizTitle, @description, @status)
            `);
        
        // Cập nhật ordersUsed của User
        await pool.request()
            .input('userId', sql.NVarChar(50), o.userId)
            .query('UPDATE Users SET ordersUsed = ordersUsed + 1 WHERE id = @userId');

        res.json({ success: true, id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/orders/:id', async (req, res) => {
    try {
        const { status, resultLink, adminNote } = req.body;
        await pool.request()
            .input('id', sql.NVarChar(50), req.params.id)
            .input('status', sql.NVarChar(20), status)
            .input('resultLink', sql.NVarChar(sql.MAX), resultLink || null)
            .input('adminNote', sql.NVarChar(sql.MAX), adminNote || null)
            .query('UPDATE Orders SET status = @status, resultLink = @resultLink, adminNote = @adminNote WHERE id = @id');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server API is running on http://localhost:${PORT}`);
});
