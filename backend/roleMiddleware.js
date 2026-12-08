const jwt = require("jsonwebtoken");
const { secret } = require("./config");

module.exports = function (requiredRole) {
    return function (req, res, next) {
        try {
            const authHeader = req.headers.authorization;
            if (!authHeader) {
                return res.status(401).json({ message: 'Нет токена' });
            }

            const token = authHeader.split(' ')[1];
            const decoded = jwt.verify(token, secret);

            if (decoded.role !== requiredRole) {
                return res.status(403).json({ message: 'Доступ запрещён: недостаточно прав' });
            }

            req.user = decoded;
            next();
        } catch (err) {
            return res.status(401).json({ message: 'Невалидный токен' });
        }
    };
};
