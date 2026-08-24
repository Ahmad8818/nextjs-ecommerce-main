import { db } from "@/lib/db";
import type { AddressInput, AddressUpdateInput } from "@/lib/validations/checkout";

/**
 * Address book (Phase 3). All operations are scoped to a userId — the route
 * layer passes the authenticated user's id, never a client-supplied one (guards
 * IDOR). At most one default address per user is maintained here.
 */

export async function listAddresses(userId: string) {
  return db.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
}

export async function getAddress(userId: string, id: string) {
  const address = await db.address.findUnique({ where: { id } });
  if (!address || address.userId !== userId) return null;
  return address;
}

export async function createAddress(userId: string, input: AddressInput) {
  const existingCount = await db.address.count({ where: { userId } });
  // First address is default automatically; otherwise honour the flag.
  const makeDefault = existingCount === 0 ? true : !!input.isDefault;

  if (makeDefault) {
    await db.address.updateMany({ where: { userId }, data: { isDefault: false } });
  }

  return db.address.create({
    data: {
      userId,
      fullName: input.fullName,
      phone: input.phone,
      country: input.country,
      city: input.city,
      area: input.area ?? undefined,
      addressLine: input.addressLine,
      postalCode: input.postalCode ?? undefined,
      isDefault: makeDefault,
    },
  });
}

export async function updateAddress(
  userId: string,
  id: string,
  input: AddressUpdateInput
) {
  const existing = await getAddress(userId, id);
  if (!existing) return null;

  if (input.isDefault === true) {
    await db.address.updateMany({ where: { userId }, data: { isDefault: false } });
  }

  return db.address.update({
    where: { id },
    data: {
      fullName: input.fullName ?? undefined,
      phone: input.phone ?? undefined,
      country: input.country ?? undefined,
      city: input.city ?? undefined,
      area: input.area === undefined ? undefined : input.area,
      addressLine: input.addressLine ?? undefined,
      postalCode: input.postalCode === undefined ? undefined : input.postalCode,
      isDefault: input.isDefault ?? undefined,
    },
  });
}

export async function deleteAddress(userId: string, id: string): Promise<boolean> {
  const existing = await getAddress(userId, id);
  if (!existing) return false;
  await db.address.delete({ where: { id } });
  // If we removed the default, promote the most recently updated remaining one.
  if (existing.isDefault) {
    const next = await db.address.findFirst({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    if (next) {
      await db.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  }
  return true;
}

export async function setDefaultAddress(userId: string, id: string): Promise<boolean> {
  const existing = await getAddress(userId, id);
  if (!existing) return false;
  await db.address.updateMany({ where: { userId }, data: { isDefault: false } });
  await db.address.update({ where: { id }, data: { isDefault: true } });
  return true;
}
