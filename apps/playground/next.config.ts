import type { NextConfig } from "next";

// Firebase's sign-in helper pages: a local server in development, Firebase Hosting when deployed.
const firebaseHelper =
    process.env.NODE_ENV === 'development'
        ? 'http://localhost:3001/:path*'
        : `https://${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.firebaseapp.com/__/:path*`;

const nextConfig: NextConfig = {
    async headers() {
        return [
            {
                source: '/api/auth/(.*)',
                headers: [
                    { key: 'Access-Control-Allow-Credentials', value: 'true' },
                    { key: 'Access-Control-Allow-Origin', value: 'http://localhost:3000' },
                    { key: 'Access-Control-Allow-Methods', value: 'GET,OPTIONS,PATCH,DELETE,POST,PUT' },
                    { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
                ],
            }
        ]
    },

    async rewrites() {
        return [
            {
                source: '/__/:path*',
                destination: firebaseHelper
            }
        ]
    }

};

export default nextConfig;
