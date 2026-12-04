
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import User from "../../models/User";
import { AppError } from "../../shared/errors/AppError";
import { env } from "../../config/environment";
import { dispatchJob } from "../../../worker/job.queue";

import {
    RegisterInput,
    LoginInput,
    registerSchema,
    loginSchema,
} from "./validation";

const SALT_ROUNDS = 12;

const generateToken = (userId: string): string => {
    return jwt.sign(
        { sub: userId },
        env.JWT_SECRET,
        { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
    );
};

class AuthService {
    public async registerUser(body: unknown) {
        const data: RegisterInput = registerSchema.parse(body);
        const email = data.email.toLowerCase();

        const existingUser = await User.findOne({
            where: { email },
        });

        if (existingUser) {
            throw new AppError("Email already registered", 409);
        }

        const hashedPassword = await bcrypt.hash(
            data.password,
            SALT_ROUNDS
        );

        const user = await User.create({
            name: data.name,
            email,
            password: hashedPassword,
        });

        await dispatchJob({
            queue: "notifications",
            name: "notification.welcome",
            payload: { recipient: user.email },
        });

        const token = generateToken(user.id);

        return {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
            },
            token,
        };
    }

    public async loginUser(body: unknown) {
        const data: LoginInput = loginSchema.parse(body);
        const email = data.email.toLowerCase();

        const user = await User.findOne({
            where: { email },
        });

        if (!user) {
            throw new AppError("Invalid credentials", 401);
        }

        if (!user.isActive) {
            throw new AppError("Account is inactive", 403);
        }

        const passwordMatches = await bcrypt.compare(
            data.password,
            user.password
        );

        if (!passwordMatches) {
            throw new AppError("Invalid credentials", 401);
        }

        const token = generateToken(user.id);

        return {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
            },
            token,
        };
    }
}

export const authService = new AuthService();

export default authService;
