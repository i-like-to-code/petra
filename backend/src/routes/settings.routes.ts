import { Router, Request, Response, NextFunction } from 'express';
import { settingsService } from '../services/settings.service';
import { authenticateJwt, authorizeAdmin } from '../middleware/auth.middleware';

// Sends validation errors (statusCode) back to the client as-is
function handleError(error: any, res: Response, next: NextFunction) {
  if (error?.statusCode) {
    res.status(error.statusCode).json({ success: false, message: error.message });
    return;
  }
  next(error);
}

/**
 * Admin settings: /api/admin/settings
 */
const router = Router();
router.use(authenticateJwt, authorizeAdmin);

// GET /api/admin/settings/commission - current agent commission rule
router.get('/commission', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await settingsService.getCommissionSettings();
    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    handleError(error, res, next);
  }
});

// PUT /api/admin/settings/commission - { type: 'percent' | 'per_bag', value: number }
router.put('/commission', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await settingsService.updateCommissionSettings(req.body || {});
    res.status(200).json({ success: true, message: 'Commission settings saved.', data: settings });
  } catch (error) {
    handleError(error, res, next);
  }
});

// GET /api/admin/settings/payment - GST rate and credit card option shown at checkout
router.get('/payment', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await settingsService.getPaymentSettings() });
  } catch (error) {
    handleError(error, res, next);
  }
});

// PUT /api/admin/settings/payment - { gstRate?: number, creditCardEnabled?: boolean }
router.put('/payment', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await settingsService.updatePaymentSettings(req.body || {});
    res.status(200).json({ success: true, message: 'Payment settings saved.', data: settings });
  } catch (error) {
    handleError(error, res, next);
  }
});

// GET /api/admin/settings/home-banner - mobile Home screen banner text
router.get('/home-banner', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const banner = await settingsService.getHomeBanner();
    res.status(200).json({ success: true, data: banner });
  } catch (error) {
    handleError(error, res, next);
  }
});

// PUT /api/admin/settings/home-banner - { badge, title, buttonText }
router.put('/home-banner', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const banner = await settingsService.updateHomeBanner(req.body || {});
    res.status(200).json({ success: true, message: 'Home banner saved.', data: banner });
  } catch (error) {
    handleError(error, res, next);
  }
});

// GET /api/admin/settings/contact - Help & Support contact phones & emails for mobile app
router.get('/contact', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contact = await settingsService.getContactSettings();
    res.status(200).json({ success: true, data: contact });
  } catch (error) {
    handleError(error, res, next);
  }
});

// PUT /api/admin/settings/contact - update support phones, emails, and heading
router.put('/contact', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contact = await settingsService.updateContactSettings(req.body || {});
    res.status(200).json({ success: true, message: 'Support contact settings saved.', data: contact });
  } catch (error) {
    handleError(error, res, next);
  }
});

router.patch('/contact', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contact = await settingsService.updateContactSettings(req.body || {});
    res.status(200).json({ success: true, message: 'Support contact settings saved.', data: contact });
  } catch (error) {
    handleError(error, res, next);
  }
});

/**
 * Public settings read by the mobile app: /api/settings
 */
const publicRouter = Router();

// GET /api/settings/payment
publicRouter.get('/payment', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await settingsService.getPaymentSettings();
    // Bank / UPI details are returned only with a pending order, never on this public route
    res.status(200).json({
      success: true,
      data: {
        gstRate: settings.gstRate,
        upiEnabled: Boolean(settings.upiId),
        bankTransferEnabled: Boolean(settings.bankDetails.accountNumber),
      },
    });
  } catch (error) {
    handleError(error, res, next);
  }
});

// GET /api/settings/home-banner
publicRouter.get('/home-banner', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const banner = await settingsService.getHomeBanner();
    res.status(200).json({ success: true, data: banner });
  } catch (error) {
    handleError(error, res, next);
  }
});

// GET /api/settings/contact
publicRouter.get('/contact', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contact = await settingsService.getContactSettings();
    res.status(200).json({ success: true, data: contact });
  } catch (error) {
    handleError(error, res, next);
  }
});

// Authenticated admin writes on /api/settings/contact (compatibility path)
publicRouter.put('/contact', authenticateJwt, authorizeAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contact = await settingsService.updateContactSettings(req.body || {});
    res.status(200).json({ success: true, message: 'Support contact settings saved.', data: contact });
  } catch (error) {
    handleError(error, res, next);
  }
});

publicRouter.patch('/contact', authenticateJwt, authorizeAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contact = await settingsService.updateContactSettings(req.body || {});
    res.status(200).json({ success: true, message: 'Support contact settings saved.', data: contact });
  } catch (error) {
    handleError(error, res, next);
  }
});

export { publicRouter as publicSettingsRoutes };
export default router;
