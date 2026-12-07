"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiFetch } from "@/lib/api";
import { User } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

const registerSchema = z.object({
  full_name: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Minimum 6 characters"),
  role: z.enum(["seeker", "owner", "builder"]),
  country_code: z.enum(["IN", "AE"]),
  phone: z.string().optional(),
  organization_name: z.string().optional(),
  registration_number: z.string().optional(),
});

type RegisterValues = z.infer<typeof registerSchema>;

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithToken } = useApp();
  const [error, setError] = useState<string | null>(null);

  const initialRole = (searchParams.get("role") as "seeker" | "owner" | "builder") || "seeker";

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: ["seeker", "owner", "builder"].includes(initialRole) ? initialRole : "seeker",
      country_code: "IN",
    },
  });

  const selectedRole = watch("role");
  const selectedCountry = watch("country_code");

  const onSubmit = async (values: RegisterValues) => {
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(values),
      });
      loginWithToken(res.access_token, res.user);
      router.push(values.role === "builder" ? "/builder" : values.role === "owner" ? "/owner" : "/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-soft space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy">Create your RAJ ASSOCIATES Account</h1>
          <p className="mt-1 text-xs text-slate-500">
            Join India & UAE&apos;s broker-free marketplace as a Seeker, Property Owner, or Developer.
          </p>
        </div>

        {error && <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{error}</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Account Role</label>
              <select {...register("role")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">
                <option value="seeker">Property Seeker</option>
                <option value="owner">Property Owner</option>
                <option value="builder">Builder / Developer</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Primary Market</label>
              <select {...register("country_code")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">
                <option value="IN">🇮🇳 India (INR ₹)</option>
                <option value="AE">🇦🇪 UAE (AED)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name</label>
            <input {...register("full_name")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm" placeholder="Aarav Mehta" />
            {errors.full_name && <p className="mt-1 text-xs text-rose-600">{errors.full_name.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email Address</label>
            <input type="email" {...register("email")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm" placeholder="name@example.com" />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Phone ({selectedCountry === "IN" ? "+91" : "+971"})
              </label>
              <input
                {...register("phone")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                placeholder={selectedCountry === "IN" ? "+919820112233" : "+971501234567"}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
              <input type="password" {...register("password")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm" />
              {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
            </div>
          </div>

          {selectedRole === "builder" && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
              <p className="text-xs font-bold text-teal-900">Developer Organization Credentials</p>
              <input
                {...register("organization_name")}
                placeholder="Developer / Organization Name"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <input
                {...register("registration_number")}
                placeholder={selectedCountry === "IN" ? "RERA Registration ID" : "Dubai RERA / DED License No."}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-navy py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            {isSubmitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Already registered?{" "}
          <Link href="/auth/login" className="font-bold text-teal-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading registration...</div>}>
      <RegisterFormContent />
    </Suspense>
  );
}
