import type { Metadata } from "next";
import AuthFlow from "@/components/AuthFlow";

export const metadata: Metadata = {
    title: "Login & Verification",
    description: "Authenticate with Book My Veg via WhatsApp OTP.",
    robots: { index: false, follow: false },
};

export default function AuthPage() {
    return <AuthFlow />;
}
