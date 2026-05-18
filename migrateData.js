require('dotenv').config();
const sql = require('mssql');
const ExcelJS = require('exceljs');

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

async function migrateData() {
    try {
        console.log('⏳ Đọc file Excel quizzes.xlsx...');
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.readFile('quizzes.xlsx');
        
        const worksheet = workbook.worksheets[0]; // Lấy tab đầu tiên
        const quizzes = [];

        // Tìm dòng chứa tiêu đề các Category. Dựa vào ảnh, dòng 2 là tiêu đề.
        const categoryRow = worksheet.getRow(2);
        const categoryMap = {};
        
        categoryRow.eachCell((cell, colNumber) => {
            const val = cell.value ? cell.value.toString().trim() : '';
            if (val) {
                categoryMap[colNumber] = val;
            }
        });

        console.log('✅ Tìm thấy các Chủ đề (Category):', Object.values(categoryMap));

        // Lặp qua các dòng từ dòng 3 trở đi để bóc tách link
        worksheet.eachRow((row, rowNumber) => {
            if (rowNumber <= 2) return; // Bỏ qua 2 dòng đầu

            // Lặp qua các cột có Category tương ứng
            Object.keys(categoryMap).forEach(colNumberStr => {
                const colNumber = parseInt(colNumberStr);
                const cell = row.getCell(colNumber);
                
                if (!cell || !cell.value) return;

                let title = '';
                let url = '';

                // Nếu giá trị cell là dạng object { text, hyperlink }
                if (typeof cell.value === 'object') {
                    if (cell.value.hyperlink) {
                        url = cell.value.hyperlink;
                        title = cell.value.text ? cell.value.text.toString() : 'Quiz';
                    } else if (cell.value.text && cell.hyperlink) { // Fallback
                        title = cell.value.text.toString();
                        url = cell.hyperlink;
                    }
                } else {
                    // Nếu là chuỗi bình thường nhưng cell có gán thuộc tính hyperlink
                    title = cell.value.toString();
                    if (cell.hyperlink) {
                        url = cell.hyperlink;
                    }
                }

                // Nếu lấy được link thì lưu vào mảng
                if (title && url) {
                    quizzes.push({
                        id: `qz-${Date.now()}-${rowNumber}-${colNumber}`,
                        title: title.trim(),
                        category: categoryMap[colNumber],
                        url: url.trim(),
                        platform: 'Quiz.com',
                        difficulty: 'Trung bình',
                        questions: 10,
                        active: 1,
                        visibility: 'private'
                    });
                }
            });
        });

        console.log(`✅ Đã bóc tách được ${quizzes.length} bài quiz từ Excel!`);

        if (quizzes.length === 0) {
            console.log('⚠️ Không bóc tách được link nào. Vui lòng kiểm tra lại cấu trúc file Excel (các chủ đề có nằm ở Dòng 2 không, và link có phải dạng Hyperlink chuẩn không).');
            return;
        }

        console.log('⏳ Đang kết nối tới SQL Server...');
        let pool = await sql.connect(dbConfig);
        console.log('✅ Kết nối SQL Server thành công.');

        console.log('⏳ Đang dọn dẹp dữ liệu cũ (nếu có)...');
        await pool.request().query('DELETE FROM Quizzes');

        console.log(`⏳ Đang tiến hành Insert tự động vào Database...`);
        let count = 0;

        for (let q of quizzes) {
            await pool.request()
                .input('id', sql.NVarChar(50), q.id)
                .input('title', sql.NVarChar(255), q.title)
                .input('description', sql.NVarChar(sql.MAX), '')
                .input('image', sql.NVarChar(sql.MAX), 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&q=80') // Ảnh mặc định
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
            count++;
        }

        console.log(`🎉 HOÀN THÀNH! Đã Insert thành công ${count} bài quiz vào SQL Server!`);

    } catch (err) {
        console.error('❌ Có lỗi xảy ra:', err);
    } finally {
        process.exit(0);
    }
}

migrateData();
