import { Router, Request, Response } from "express";

import { authenticate } from "../shared/middleware/auth.middleware";

const router = Router();

router.get(
    "/me",
    authenticate,
    (req: Request, res: Response) => {
        res.status(200).json({
            success: true,
            message: "Authenticated successfully",
            userId: req.userId,
        });
    }
);

export default router;