import type { Metadata } from "next";
import AuthFlow from "@/components/AuthFlow";

export const metadata: Metadata = {
    title: "Login & Sign Up",
    description: "Log in or sign up to Book My Veg with WhatsApp OTP.",
    robots: { index: false, follow: false },
};

export default function LoginPage() {
    return <AuthFlow />;
}
