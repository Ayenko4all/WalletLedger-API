import { UniqueConstraintError } from "sequelize";

import { User } from "../../models";
import { AppError } from "../../shared/errors/AppError";
import { updateUserProfileSchema } from "./user.validation";

export interface UserProfile {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const profileAttributes = [
    "id",
    "name",
    "email",
    "isActive",
    "createdAt",
    "updatedAt",
] as const;

const findActiveUser = async (userId: string): Promise<User> => {
    const user = await User.findByPk(userId, {
        attributes: [...profileAttributes],
    });

    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (!user.isActive) {
        throw new AppError("Account is inactive", 403);
    }

    return user;
};

const toUserProfile = (user: User): UserProfile => ({
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
});

class UserService {
    public async getUserProfile(userId: string): Promise<UserProfile> {
        const user = await findActiveUser(userId);

        return toUserProfile(user);
    }

    public async updateUserProfile(
        userId: string,
        body: unknown
    ): Promise<UserProfile> {
        const input = updateUserProfileSchema.parse(body);
        const user = await findActiveUser(userId);

        if (input.name !== undefined) {
            user.name = input.name;
        }

        if (input.email !== undefined) {
            user.email = input.email;
        }

        try {
            await user.save();
        } catch (error) {
            if (error instanceof UniqueConstraintError) {
                throw new AppError("Email already registered", 409);
            }

            throw error;
        }

        return toUserProfile(user);
    }
}

export const userService = new UserService();

export default userService;