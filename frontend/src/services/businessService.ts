
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp
} from "firebase/firestore";

import { db, auth } from "../firebase";

import type {
  BusinessModule,
  CreateBusinessInput
} from "../types/business";

const DEFAULT_MODULES: BusinessModule[] = [
  "employees",
  "payroll",
  "attendance",
  "expenses",
  "revenue",
  "projects",
  "crm",
  "documents",
  "reports",
  "industry"
];

export async function createBusiness(
  input: CreateBusinessInput
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login first.");
  }

  const businessRef = doc(collection(db, "businesses"));

  const memberRef = doc(
    db,
    "businesses",
    businessRef.id,
    "members",
    user.uid
  );

  const userRef = doc(db, "users", user.uid);

  await runTransaction(db, async (transaction) => {
    transaction.set(businessRef, {
      businessName: input.businessName.trim(),
      ownerId: user.uid,
      industry: input.industry,
      ...(input.industry === "other"
        ? { customIndustry: input.customIndustry?.trim() || "" }
        : {}),
      currency: input.currency,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      enabledModules: DEFAULT_MODULES,
      createdAt: serverTimestamp()
    });

    transaction.set(memberRef, {
      uid: user.uid,
      role: "owner",
      status: "active",
      createdAt: serverTimestamp()
    });

    transaction.update(userRef, {
      businessId: businessRef.id,
      accountType: "owner"
    });
  });

  return businessRef.id;
}
