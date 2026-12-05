const mysql = require('mysql2');

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Vinh11072007!',
    database: 'db_307c7',
    port: 3306,
    allowPublicKeyRetrieval: true,
    ssl: false
});

db.connect((err) => {
    if (err) {
        console.log(err);
        return;
    }

    console.log('KẾT NỐI THÀNH CÔNG');
});

db.end();
