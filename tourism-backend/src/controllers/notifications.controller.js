const notificationsService = require('../services/notifications.service');

exports.listMy = async (req, res, next) => {
  try {
    const result = await notificationsService.listMyNotifications(req.user.id, req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.markRead = async (req, res, next) => {
  try {
    const updated = await notificationsService.markRead(Number(req.params.id), req.user.id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
};

exports.markAllRead = async (req, res, next) => {
  try {
    const result = await notificationsService.markAllRead(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.listAllAdmin = async (req, res, next) => {
  try {
    const rows = await notificationsService.listAllAdmin(req.query);
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.sendAdminAlert = async (req, res, next) => {
  try {
    const created = await notificationsService.sendAdminAlert(req.body);
    res.status(201).json({
      message: 'Notification dispatched',
      notifications: created,
    });
  } catch (err) {
    next(err);
  }
};
