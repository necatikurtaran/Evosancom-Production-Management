/**
 * EVOSANCOM - Role-Based Access Control
 * Rol bazlı erişim kontrolü
 */

const ROLES = {
  FactoryManager: "FactoryManager",
  Dealer: "Dealer",
  Customer: "Customer",
  Warehouse: "Warehouse",
  Production: "Production",
  Accounting: "Accounting",
  TechnicalService: "TechnicalService",
};

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Oturum açmanız gerekiyor." });
    }
    const userRole = req.user.role;
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        error: "Bu işlem için yetkiniz bulunmuyor.",
        required: allowedRoles,
      });
    }
    next();
  };
}

module.exports = { requireRole, ROLES };


