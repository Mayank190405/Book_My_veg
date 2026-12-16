"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ChevronLeft,
    ChevronDown,
    ArrowLeft,
    ArrowRight,
    MessageSquare,
    ShieldCheck,
    User,
    MapPin,
    Navigation,
    Home,
    Briefcase,
    Loader2,
} from "lucide-react";
import { toast } from "sonner";
import {
    sendOtp,
    verifyOtp,
    updateProfile,
    createAddress,
    reverseGeocode,
} from "@/lib/clientApi";
import { useUserStore } from "@/store/useUserStore";

type AuthStep = "login" | "otp" | "setup";

const MOSAIC_ROW_1 = [
    { label: "Desi Vine Tomatoes", img: "/images/mosaic_tomatoes.jpg", cover: true },
    { label: "Fresh Seasonal Fruits", img: "/images/cutout_fruits_perfect.png", cover: false },
    { label: "Exotic Broccoli", img: "/images/mosaic_broccoli.jpg", cover: true },
];

const MOSAIC_ROW_2 = [
    { label: "Fresh Coriander", img: "/images/mosaic_coriander.jpg", cover: true },
    { label: "Fresh Dairy", img: "/images/dairy_eggs_banner.png", cover: true },
    { label: "Exotic Avocado", img: "/images/avocado_cutout.jpg", cover: true },
    { label: "Fresh Produce", img: "/images/fresh_produce_banner.png", cover: true },
];

const MOSAIC_ROW_3 = [
    { label: "Harvest Basket", img: "/images/login_basket.png", cover: true },
    { label: "Farm Crate", img: "/images/login_crate.png", cover: true },
    { label: "Fresh Grocery Bag", img: "/images/hero_grocery_bag.jpg", cover: true },
];

export default function AuthFlow() {
    const router = useRouter();
    const [step, setStep] = useState<AuthStep>("login");
    const [phone, setPhone] = useState("");
    const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
    const [resendTimer, setResendTimer] = useState(0);
    const [loading, setLoading] = useState(false);

    // Setup step state
    const [fullName, setFullName] = useState("");
    const [addressType, setAddressType] = useState<"HOME" | "WORK" | "OTHER">("HOME");
    const [flatBuilding, setFlatBuilding] = useState("");
    const [streetArea, setStreetArea] = useState("");
    const [pincode, setPincode] = useState("422013");
    const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
    const [gpsLoading, setGpsLoading] = useState(false);

    const user = useUserStore((s) => s.user);
    const setSelectedAddress = useUserStore((s) => s.setSelectedAddress);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const params = new URLSearchParams(window.location.search);
        if (params.get("step") === "setup" && user) {
            setStep("setup");
            if (user.name && !fullName) setFullName(user.name);
        }
    }, [user, fullName]);

    const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

    useEffect(() => {
        if (resendTimer <= 0) return;
        const timer = setInterval(() => {
            setResendTimer((t) => (t <= 1 ? 0 : t - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendTimer]);

    const handleSendOtp = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const cleanPhone = phone.replace(/\D/g, "");
        if (cleanPhone.length !== 10) {
            toast.error("Please enter a valid 10-digit mobile number");
            return;
        }
        setLoading(true);
        try {
            await sendOtp(cleanPhone);
            setPhone(cleanPhone);
            setStep("otp");
            setResendTimer(30);
            toast.success("WhatsApp OTP sent!");
            setTimeout(() => otpRefs.current[0]?.focus(), 100);
        } catch (err: any) {
            toast.error(err.message || "Failed to send OTP");
        } finally {
            setLoading(false);
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        const digitsOnly = value.replace(/\D/g, "");
        if (digitsOnly.length > 1) {
            const pasted = digitsOnly.slice(0, 6).split("");
            const next = [...otpDigits];
            for (let i = 0; i < 6; i++) {
                next[i] = pasted[i] || "";
            }
            setOtpDigits(next);
            const focusIdx = Math.min(pasted.length, 5);
            otpRefs.current[focusIdx]?.focus();
            return;
        }

        const next = [...otpDigits];
        next[index] = digitsOnly;
        setOtpDigits(next);
        if (digitsOnly && index < 5) {
            otpRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
            otpRefs.current[index - 1]?.focus();
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        const otp = otpDigits.join("");
        if (otp.length !== 6) {
            toast.error("Please enter the 6-digit WhatsApp OTP");
            return;
        }
        setLoading(true);
        try {
            const res = await verifyOtp(phone, otp);
            toast.success("Verified! Welcome to Book My Veg");
            const needsSetup = res.isNewUser || !res.user?.name || res.user?.name === "Customer";
            if (needsSetup) {
                setStep("setup");
            } else {
                router.push("/");
            }
        } catch (err: any) {
            toast.error(err.message || "Invalid or expired OTP");
        } finally {
            setLoading(false);
        }
    };

    const handleGpsFill = () => {
        if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
            toast.error("GPS is not supported on this browser");
            return;
        }
        setGpsLoading(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                setCoords({ lat: latitude, lng: longitude });
                try {
                    const geo = await reverseGeocode(latitude, longitude);
                    if (geo?.place_name) {
                        setStreetArea(geo.place_name);
                        const pinMatch = geo.place_name.match(/\b\d{6}\b/);
                        if (pinMatch) setPincode(pinMatch[0]);
                    }
                    toast.success("Location detected!");
                } catch {
                    toast.success("GPS coordinates captured");
                } finally {
                    setGpsLoading(false);
                }
            },
            () => {
                setGpsLoading(false);
                toast.error("Could not access GPS location");
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    };

    const handleSaveSetup = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (fullName.trim().length >= 2) {
                await updateProfile({ name: fullName.trim() });
            }
            const combinedAddress = [flatBuilding.trim(), streetArea.trim()].filter(Boolean).join(", ");
            if (combinedAddress) {
                await createAddress({
                    type: addressType,
                    fullAddress: combinedAddress,
                    pincode: pincode || "422013",
                    latitude: coords?.lat,
                    longitude: coords?.lng,
                    isDefault: true,
                });
                setSelectedAddress({
                    type: addressType,
                    fullAddress: combinedAddress,
                    latitude: coords?.lat,
                    longitude: coords?.lng,
                });
            }
            toast.success("Profile saved! Happy shopping");
            router.push("/");
        } catch (err: any) {
            toast.error(err.message || "Could not save details");
        } finally {
            setLoading(false);
        }
    };

    if (step === "otp") {
        return (
            <div className="h-dvh w-full overflow-hidden bg-[#F6FBF2] text-[#181D18] flex items-center justify-center">
                <div className="h-full sm:h-[844px] sm:max-h-[95dvh] w-full max-w-[390px] overflow-hidden bg-[#F6FBF2] flex flex-col justify-between px-4 py-4">
                    <header className="flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => setStep("login")}
                            aria-label="Back to login"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#C3C8C0] text-[#181D18] active:scale-95 transition-transform"
                        >
                            <ArrowLeft className="h-[18px] w-[18px]" />
                        </button>
                        <div className="h-10 w-10 rounded-full bg-white border border-[#C3C8C0]/70 p-1 flex items-center justify-center overflow-hidden shadow-2xs">
                            <img src="/logo.png" alt="Book My Veg" className="h-full w-full object-contain" />
                        </div>
                    </header>

                    <main className="flex-1 flex flex-col gap-6 pt-6">
                        <div className="flex flex-col gap-2.5">
                            <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#D6FAD7] text-[#19371F] px-3 py-1">
                                <MessageSquare className="h-3.5 w-3.5" />
                                <span className="text-[11px] font-semibold tracking-[0.2px]">WhatsApp Verification</span>
                            </div>

                            <h1 className="font-display text-[28px] leading-[34px] tracking-[-0.5px] font-bold text-[#181D18]">
                                Enter WhatsApp OTP
                            </h1>
                            <p className="text-[14px] leading-[20px] text-[#3F493F]">
                                We sent a 6-digit code to{" "}
                                <span className="font-display font-semibold text-[#181D18] tabular-nums">+91 {phone}</span>
                                <button
                                    type="button"
                                    onClick={() => setStep("login")}
                                    className="font-display font-semibold text-[12px] text-[#005123] ml-1.5 underline underline-offset-2"
                                >
                                    Edit
                                </button>
                            </p>
                        </div>

                        <form onSubmit={handleVerifyOtp} className="flex flex-col gap-5">
                            <div className="grid grid-cols-6 gap-2">
                                {otpDigits.map((digit, idx) => (
                                    <input
                                        key={idx}
                                        ref={(el) => {
                                            otpRefs.current[idx] = el;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={digit}
                                        placeholder="•"
                                        aria-label={`Digit ${idx + 1}`}
                                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                        className={`h-14 w-full rounded-2xl bg-white text-center font-display text-[20px] font-bold text-[#181D18] tabular-nums outline-none transition-all ${
                                            digit
                                                ? "border-2 border-[#005123]"
                                                : "border border-[#C3C8C0] focus:border-2 focus:border-[#005123]"
                                        }`}
                                    />
                                ))}
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-full bg-[#005123] hover:bg-[#0E6B33] disabled:opacity-60 py-3.5 px-4 text-center font-display text-[14px] font-semibold text-white shadow-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                            >
                                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                                <span>Verify &amp; Start Shopping</span>
                            </button>

                            <div className="flex items-center justify-between pt-1">
                                <span className="text-[12px] text-[#3F493F]">Didn&apos;t receive it on WhatsApp?</span>
                                <button
                                    type="button"
                                    disabled={resendTimer > 0 || loading}
                                    onClick={() => handleSendOtp()}
                                    className="font-display text-[12px] font-semibold text-[#005123] disabled:text-[#6F7A6F] tabular-nums"
                                >
                                    {resendTimer > 0
                                        ? `Resend in 00:${String(resendTimer).padStart(2, "0")}`
                                        : "Resend OTP"}
                                </button>
                            </div>
                        </form>
                    </main>

                    <footer className="rounded-2xl bg-[#F1F5ED] border border-[#C3C8C0]/60 px-3.5 py-2.5 flex items-center gap-2">
                        <ShieldCheck className="h-[18px] w-[18px] text-[#005123] shrink-0" />
                        <p className="text-[12px] text-[#3F493F]">Secured by Book My Veg WhatsApp verification.</p>
                    </footer>
                </div>
            </div>
        );
    }

    if (step === "setup") {
        return (
            <div className="h-dvh w-full overflow-hidden bg-[#F6FBF2] text-[#181D18] flex items-center justify-center">
                <div className="h-full sm:h-[844px] sm:max-h-[95dvh] w-full max-w-[390px] overflow-hidden bg-[#F6FBF2] flex flex-col justify-between px-4 py-4">
                    <header className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setStep("otp")}
                                aria-label="Back"
                                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#C3C8C0] text-[#181D18] active:scale-95 transition-transform"
                            >
                                <ArrowLeft className="h-[18px] w-[18px]" />
                            </button>
                            <div className="h-10 w-10 rounded-full bg-white border border-[#C3C8C0]/70 p-1 flex items-center justify-center overflow-hidden shadow-2xs">
                                <img src="/logo.png" alt="Book My Veg" className="h-full w-full object-contain" />
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => router.push("/")}
                            className="inline-flex items-center gap-1 rounded-full bg-white border border-[#C3C8C0] px-3.5 py-1.5 font-display text-[12px] font-semibold text-[#005123] shadow-2xs active:scale-95 transition-transform"
                        >
                            <span>Skip for now</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                    </header>

                    <main className="flex-1 flex flex-col gap-5 py-5">
                        <div className="flex flex-col gap-1.5">
                            <span className="self-start inline-flex items-center rounded-full bg-[#D6FAD7] text-[#19371F] px-3 py-0.5 font-display text-[11px] font-semibold">
                                Quick Setup (Optional)
                            </span>
                            <h1 className="font-display text-[28px] leading-[34px] tracking-[-0.5px] font-bold text-[#181D18]">
                                Your name &amp; address
                            </h1>
                            <p className="text-[14px] leading-[20px] text-[#3F493F]">
                                Save your details for faster checkout, or skip and browse fresh produce first.
                            </p>
                        </div>

                        <form onSubmit={handleSaveSetup} className="flex flex-col gap-3.5">
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="setup-name" className="font-display text-[11px] font-semibold uppercase tracking-[0.25px] text-[#3F493F]">
                                    Full Name
                                </label>
                                <div className="flex items-center gap-2.5 rounded-full bg-white border border-[#C3C8C0] px-4 py-3 focus-within:border-[#005123] shadow-2xs">
                                    <User className="h-[18px] w-[18px] text-[#005123] shrink-0" />
                                    <input
                                        id="setup-name"
                                        type="text"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="e.g. Mangesh Deshmukh"
                                        className="w-full border-0 bg-transparent p-0 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] outline-none"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleGpsFill}
                                disabled={gpsLoading}
                                className="rounded-2xl bg-[#D6FAD7]/65 border border-[#005123]/30 px-3.5 py-3 flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    {gpsLoading ? (
                                        <Loader2 className="h-5 w-5 text-[#005123] animate-spin shrink-0" />
                                    ) : (
                                        <Navigation className="h-5 w-5 text-[#005123] shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                        <p className="font-display text-[12px] font-semibold text-[#005123]">Use current GPS location</p>
                                        <p className="text-[12px] text-[#3F493F] truncate">
                                            {coords ? "Location captured" : "Auto-detect your street & pincode"}
                                        </p>
                                    </div>
                                </div>
                                <span className="font-display text-[11px] font-semibold text-[#005123] shrink-0">Auto-fill</span>
                            </button>

                            <div className="flex flex-col gap-1.5">
                                <span className="font-display text-[11px] font-semibold uppercase tracking-[0.25px] text-[#3F493F]">
                                    Save Address As
                                </span>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { id: "HOME" as const, label: "Home", Icon: Home },
                                        { id: "WORK" as const, label: "Work", Icon: Briefcase },
                                        { id: "OTHER" as const, label: "Other", Icon: MapPin },
                                    ].map(({ id, label, Icon }) => (
                                        <button
                                            key={id}
                                            type="button"
                                            onClick={() => setAddressType(id)}
                                            className={`rounded-full py-2 font-display text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                                                addressType === id
                                                    ? "bg-[#005123] text-white"
                                                    : "bg-white border border-[#C3C8C0] text-[#181D18]"
                                            }`}
                                        >
                                            <Icon className="h-3.5 w-3.5" />
                                            <span>{label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="setup-flat" className="font-display text-[11px] font-semibold uppercase tracking-[0.25px] text-[#3F493F]">
                                    Flat / House No. &amp; Building
                                </label>
                                <input
                                    id="setup-flat"
                                    type="text"
                                    value={flatBuilding}
                                    onChange={(e) => setFlatBuilding(e.target.value)}
                                    placeholder="e.g. Flat 302, Green Park Apartments"
                                    className="w-full rounded-full bg-white border border-[#C3C8C0] px-4 py-3 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] focus:border-[#005123] outline-none shadow-2xs"
                                />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="setup-area" className="font-display text-[11px] font-semibold uppercase tracking-[0.25px] text-[#3F493F]">
                                    Area, Street &amp; Landmark
                                </label>
                                <input
                                    id="setup-area"
                                    type="text"
                                    value={streetArea}
                                    onChange={(e) => setStreetArea(e.target.value)}
                                    placeholder="e.g. Canada Corner, Govind Nagar, Nashik"
                                    className="w-full rounded-full bg-white border border-[#C3C8C0] px-4 py-3 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] focus:border-[#005123] outline-none shadow-2xs"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="mt-2 w-full rounded-full bg-[#005123] hover:bg-[#0E6B33] disabled:opacity-60 py-3.5 px-4 text-center font-display text-[14px] font-semibold text-white shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                            >
                                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                                <span>Save &amp; Start Shopping</span>
                                <ArrowRight className="h-4 w-4" />
                            </button>
                        </form>
                    </main>

                    <footer className="text-center pb-1">
                        <button
                            type="button"
                            onClick={() => router.push("/")}
                            className="font-display text-[12px] font-semibold text-[#005123]"
                        >
                            Skip for now, browse produce
                        </button>
                    </footer>
                </div>
            </div>
        );
    }

    // Step 1: Login / Signup
    return (
        <div className="h-dvh w-full overflow-hidden bg-[#F6FBF2] text-[#181D18] flex items-center justify-center">
            <div className="relative h-full sm:h-[844px] sm:max-h-[95dvh] w-full max-w-[390px] bg-[#F6FBF2] flex flex-col justify-between overflow-hidden">
                {/* Top Staggered 1:1 Produce Grid with Soft Fade */}
                <header className="relative w-full overflow-hidden pt-3">
                    <Link
                        href="/"
                        aria-label="Back to home"
                        className="absolute top-4 left-4 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#C3C8C0]/70 text-[#181D18] shadow-sm active:scale-95 transition-transform"
                    >
                        <ChevronLeft className="h-5 w-5" />
                    </Link>

                    <div className="flex flex-col gap-2 px-2">
                        <div className="grid grid-cols-3 gap-2">
                            {MOSAIC_ROW_1.map((item) => (
                                <div key={item.label} className="aspect-square rounded-2xl bg-[#DFF3EC] p-1 overflow-hidden">
                                    <img
                                        src={item.img}
                                        alt={item.label}
                                        className={`h-full w-full rounded-xl ${item.cover ? "object-cover" : "object-contain p-1"}`}
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-4 gap-2 -mx-6">
                            {MOSAIC_ROW_2.map((item) => (
                                <div key={item.label} className="aspect-square rounded-2xl bg-[#DFF3EC] p-1 overflow-hidden">
                                    <img
                                        src={item.img}
                                        alt={item.label}
                                        className={`h-full w-full rounded-xl ${item.cover ? "object-cover" : "object-contain p-1"}`}
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-3 gap-2 opacity-40">
                            {MOSAIC_ROW_3.map((item) => (
                                <div key={item.label} className="aspect-square rounded-2xl bg-[#DFF3EC] p-1 overflow-hidden">
                                    <img
                                        src={item.img}
                                        alt={item.label}
                                        className={`h-full w-full rounded-xl ${item.cover ? "object-cover" : "object-contain p-1"}`}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#F6FBF2] via-[#F6FBF2]/95 to-transparent" />
                </header>

                {/* Main Auth Block */}
                <main className="relative z-10 -mt-12 flex-1 flex flex-col gap-4 px-4 pb-4">
                    <div className="flex flex-col items-center text-center gap-1.5">
                        <div className="h-20 w-20 rounded-2xl bg-white border border-[#C3C8C0]/50 shadow-md p-1.5 flex items-center justify-center mb-1 overflow-hidden">
                            <img src="/logo.png" alt="Book My Veg" className="h-full w-full object-contain" />
                        </div>
                        <h1 className="font-display text-[28px] leading-[34px] tracking-[-0.5px] font-bold text-[#181D18]">
                            Fresh produce,
                            <br />
                            zero mandi drama
                        </h1>
                        <p className="text-[14px] leading-[20px] text-[#3F493F]">
                            Log in or sign up with WhatsApp OTP
                        </p>
                    </div>

                    <form onSubmit={handleSendOtp} className="flex flex-col gap-3 mt-1">
                        <div className="flex items-stretch gap-2">
                            {/* Country Picker Pill */}
                            <div className="rounded-full bg-white border border-[#C3C8C0] px-3.5 py-3 flex items-center gap-1.5 shrink-0 shadow-2xs">
                                <svg className="h-3.5 w-5 rounded-[3px] border border-[#C3C8C0]/50" viewBox="0 0 24 16" aria-hidden="true">
                                    <rect width="24" height="5.33" fill="#FF9933" />
                                    <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
                                    <rect y="10.67" width="24" height="5.33" fill="#138808" />
                                    <circle cx="12" cy="8" r="1.8" fill="#000080" />
                                </svg>
                                <ChevronDown className="h-4 w-4 text-[#3F493F]" />
                            </div>

                            {/* Pill Mobile Input */}
                            <div className="flex-1 flex items-center gap-2 rounded-full bg-white border border-[#C3C8C0] px-4 py-3 focus-within:border-[#005123] shadow-2xs">
                                <span className="font-display text-[16px] font-semibold text-[#181D18] tabular-nums">+91</span>
                                <input
                                    id="login-phone"
                                    type="tel"
                                    inputMode="numeric"
                                    maxLength={10}
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                                    aria-label="Enter 10-digit mobile number"
                                    placeholder="Enter mobile number"
                                    className="w-full border-0 bg-transparent p-0 font-display text-[16px] font-medium text-[#181D18] tabular-nums placeholder:text-[#6F7A6F] outline-none"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-full bg-[#005123] hover:bg-[#0E6B33] disabled:opacity-60 py-3.5 px-4 text-center font-display text-[14px] font-semibold text-white shadow-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                        >
                            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
                            <span>Send WhatsApp OTP</span>
                        </button>

                        <p className="text-[12px] text-[#3F493F] text-center">
                            We&apos;ll send a verification code directly to your WhatsApp
                        </p>
                    </form>
                </main>

                <footer className="px-4 py-3 text-center">
                    <p className="text-[12px] text-[#3F493F]">
                        By continuing, you agree to our{" "}
                        <Link href="/products" className="underline decoration-[#C3C8C0] underline-offset-2 text-[#181D18]">
                            Terms of Service
                        </Link>{" "}
                        &amp;{" "}
                        <Link href="/products" className="underline decoration-[#C3C8C0] underline-offset-2 text-[#181D18]">
                            Privacy Policy
                        </Link>
                    </p>
                </footer>
            </div>
        </div>
    );
}
