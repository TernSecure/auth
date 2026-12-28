import { handleFirebaseAuthError } from '@tern-secure/shared/errors';
import type { AuthErrorResponse } from '@tern-secure/types';
import type { UserRecord } from 'firebase-admin/auth';

import { getAuthForTenant } from '../utils/admin-init';

type RetrieveUserResult = {
    data: UserRecord;
    error: null;
} | {
    data: null;
    error: AuthErrorResponse;
}

/**
 * Firebase answers INVALID_TENANT_ID for a tenant that does not exist. firebase-admin does
 * not know that code and reports `auth/internal-error`, with the answer in the message.
 */
function toErrorResponse(error: unknown): AuthErrorResponse {
    const { code, message } = (error ?? {}) as { code?: string; message?: string };
    if (code === 'auth/internal-error' && message?.includes('"INVALID_TENANT_ID"')) {
        return handleFirebaseAuthError({ code: 'auth/invalid-tenant-id' });
    }
    return handleFirebaseAuthError(error);
}

export function RetrieveUser(tenantId?: string) {
    const auth = getAuthForTenant(tenantId);

    async function getUserUid(uid: string): Promise<RetrieveUserResult> {
        try {
            const user = await auth.getUser(uid);
            return { data: user, error: null };
        } catch (error) {
            return { data: null, error: toErrorResponse(error) };
        }
    }
    async function getUserByEmail(email: string): Promise<RetrieveUserResult> {
        try {
            const user = await auth.getUserByEmail(email);
            return { data: user, error: null };
        } catch (error) {
            return { data: null, error: toErrorResponse(error) };
        }
    }

    async function getUserByPhoneNumber(phoneNumber: string): Promise<RetrieveUserResult> {
        try {
            const user = await auth.getUserByPhoneNumber(phoneNumber);
            return { data: user, error: null };
        } catch (error) {
            return { data: null, error: toErrorResponse(error) };
        }
    }

    return {
        getUserUid,
        getUserByEmail,
        getUserByPhoneNumber,
    }
}


export type { UserRecord }