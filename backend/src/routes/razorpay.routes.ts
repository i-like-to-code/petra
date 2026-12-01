import { Router, Response, NextFunction } from 'express';
import { razorpayService } from '../services/razorpay.service';
import { authenticateJwt } from '../middleware/auth.middleware';
import { AuthenticatedRequest } from '../types/auth.types';

const router = Router();

function fail(err: any, res: Response, next: NextFunction): void {
  if (err?.statusCode) {
    res.status(err.statusCode).json({ success: false, message: err.message });
    return;
  }
  next(err);
}

/** Whether online payment is available (lets the app hide the option if keys are missing) */
router.get('/config', (_req, res) => {
  res.json({ success: true, data: { enabled: razorpayService.isConfigured() } });
});

/** POST /api/payments/razorpay/orders/:id/init -> data for the native checkout SDK */
router.post('/orders/:id/init', authenticateJwt, async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await razorpayService.initNativeCheckout(req.user!.id, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    fail(err, res, next);
  }
});

/** POST /api/payments/razorpay/orders/:id/verify { razorpay_payment_id, razorpay_order_id, razorpay_signature } */
router.post('/orders/:id/verify', authenticateJwt, async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await razorpayService.verifyNativePayment(req.user!.id, req.params.id, req.body || {});
    res.json({ success: true, data });
  } catch (err) {
    fail(err, res, next);
  }
});

/** POST /api/payments/razorpay/orders/:id/status -> reconciles with Razorpay, returns { paid } */
router.post('/orders/:id/status', authenticateJwt, async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await razorpayService.reconcile(req.user!.id, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    fail(err, res, next);
  }
});

/** Razorpay -> server webhook (signature checked against the raw body) */
router.post('/webhook', async (req, res, next) => {
  try {
    await razorpayService.handleWebhook((req as any).rawBody, String(req.get('x-razorpay-signature') || ''));
    res.json({ success: true });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ success: false, message: err.message });
      return;
    }
    console.error('[Razorpay] webhook error:', err?.message);
    res.status(500).json({ success: false });
  }
});

export default router;
