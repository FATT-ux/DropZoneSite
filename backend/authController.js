const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const { secret } = require('./config');
const pool = require('./db');

const generateAccessToken = (id, username, role) => {
    const payload = { id, username, role };
    return jwt.sign(payload, secret, { expiresIn: '24h' });
};

class authController {
    async registration(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ message: 'Ошибка при регистрации', errors: errors.array() });
            }

            const { username, password, email } = req.body;

            const candidate = await pool.query(
                'SELECT id FROM users WHERE username = $1 OR email = $2',
                [username, email]
            );
            if (candidate.rows.length > 0) {
                return res.status(400).json({ message: 'Пользователь с таким именем или email уже существует' });
            }

            const hashPassword = await bcrypt.hash(password, 10);

            const result = await pool.query(
                `INSERT INTO users (username, email, password_hash, role_id) 
                 VALUES ($1, $2, $3, (SELECT id FROM roles WHERE name = 'customer')) 
                 RETURNING id, username, email, created_at`,
                [username, email, hashPassword]
            );

            const user = { ...result.rows[0], role: 'customer' };
            const token = generateAccessToken(user.id, user.username, user.role);

            return res.json({ message: 'Пользователь успешно зарегистрирован', user, token });
        } catch (e) {
            console.log('Ошибка регистрации:', e);
            res.status(500).json({ message: 'Ошибка регистрации' });
        }
    }

    async login(req, res) {
        try {
            const { username, password } = req.body;

            const result = await pool.query(
                `SELECT u.*, r.name AS role 
                 FROM users u 
                 JOIN roles r ON u.role_id = r.id 
                 WHERE u.username = $1`,
                [username]
            );
            const user = result.rows[0];

            if (!user) {
                return res.status(400).json({ message: `Пользователь ${username} не найден` });
            }

            const validPassword = await bcrypt.compare(password, user.password_hash);
            if (!validPassword) {
                return res.status(400).json({ message: 'Введён неверный пароль' });
            }

            const token = generateAccessToken(user.id, user.username, user.role);

            return res.json({
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    role: user.role
                }
            });
        } catch (e) {
            console.log('Ошибка входа:', e);
            res.status(500).json({ message: 'Ошибка входа' });
        }
    }

    async getUsers(req, res) {
        try {
            const result = await pool.query(
                `SELECT u.id, u.username, u.email, r.name AS role, u.created_at 
                 FROM users u 
                 JOIN roles r ON u.role_id = r.id 
                 ORDER BY u.id`
            );
            res.json(result.rows);
        } catch (e) {
            console.log('Ошибка получения пользователей:', e);
            res.status(500).json({ message: 'Ошибка сервера' });
        }
    }
}

module.exports = new authController();
