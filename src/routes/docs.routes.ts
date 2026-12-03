import { Router } from "express";
import swaggerUi from "swagger-ui-express";

import { swaggerSpec } from "../config/swagger";

const router = Router();

router.use((_req, res, next) => {
    res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"
    );
    next();
});

router.get("/openapi.json", (req, res) => {
    res.status(200).json(swaggerSpec);
});

router.use("/", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

export default router;
