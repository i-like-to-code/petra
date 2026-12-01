import { Router, Response, NextFunction } from 'express';
import { authenticateJwt, authorizeAdmin } from '../middleware/auth.middleware';
import { AuthenticatedRequest } from '../types/auth.types';
import { notificationService } from '../services/notification.service';

const router = Router();
router.use(authenticateJwt, authorizeAdmin);

/**
 * GET /api/admin/notifications
 * List persistent admin notifications (order cancellations, new orders, etc.)
 */
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const data = await notificationService.getAdminNotifications(limit);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/admin/notifications/read-all
 * Mark all notifications as read
 */
router.patch('/read-all', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    await notificationService.markAllAsRead();
    res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/admin/notifications/:id/read
 * Mark a single notification as read
 */
router.patch('/:id/read', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const updated = await notificationService.markAsRead(req.params.id);
    if (!updated) {
      res.status(404).json({ success: false, message: 'Notification not found.' });
      return;
    }
    res.status(200).json({
      success: true,
      data: notificationService.sanitizeNotification(updated),
    });
  } catch (error) {
    next(error);
  }
});

export default router;

