export {
    createSessionCookie,
    createCustomTokenClaims,
    clearSessionCookie
} from './sessionTernSecure'
export {
    adminTernSecureAuth,
    adminTernSecureDb,
    appCheckAdmin,
    TernSecureTenantManager
} from '../utils/admin-init'
export { initializeAdminConfig } from '../utils/config'
export { createTenant, createTenantUser } from './tenant'
export {
    CreateNextSessionCookie,
    GetNextServerSessionCookie,
    GetNextIdToken,
    SetNextServerSession,
    SetNextServerToken,
    VerifyNextTernIdToken,
    VerifyNextTernSessionCookie,
    ClearNextSessionCookie
} from './nextSessionTernSecure'

export type { SignInAuthObject, RequestState } from '../instance/backendInstance'
export { createBackendInstance, authenticateRequest, signedIn } from '../instance/backendInstance'
export { assertSessionNotRevoked, signInVerifiedEmail } from './verifiedEmail'
export type { VerifiedEmailErrorCode, VerifiedEmailResult } from './verifiedEmail'
export { RetrieveUser } from './user'
export type { UserRecord } from './user'