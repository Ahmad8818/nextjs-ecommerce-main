import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, badRequest, serverError } from "@/lib/api-response";
import { uploadImage, assertValidImage, deleteByPublicId } from "@/lib/cloudinary";
import { storeSettingsUpdateSchema } from "@/lib/validations/store";
import {
  getPublicStoreSettings,
  getStoreSettings,
  updateStoreSettings,
  type StoreSettingsUpdate,
} from "@/lib/services/settings-service";

export const dynamic = "force-dynamic";

/** GET /api/settings — public store info (footer/contact). */
export async function GET() {
  try {
    const settings = await getPublicStoreSettings();
    return ok(settings);
  } catch (error) {
    console.error("[SETTINGS_GET]", error);
    return serverError("Could not load store settings.");
  }
}

/**
 * PUT /api/settings — admin update. Accepts JSON, or multipart when replacing
 * the store logo (`logo` file + `data` JSON [+ removeLogo]).
 */
export async function PUT(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const contentType = req.headers.get("content-type") || "";
    let body: unknown;
    let file: File | null = null;
    let removeLogo = false;

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const dataStr = fd.get("data");
      body = typeof dataStr === "string" ? JSON.parse(dataStr) : {};
      const logo = fd.get("logo");
      file = logo instanceof File ? logo : null;
      removeLogo = fd.get("removeLogo") === "true";
    } else {
      body = await req.json();
    }

    const parsed = storeSettingsUpdateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);

    const update: StoreSettingsUpdate = { ...parsed.data };

    if (file && file.name) {
      assertValidImage(file);
      const current = await getStoreSettings();
      if (current.logoPublicId) await deleteByPublicId(current.logoPublicId);
      const buffer = Buffer.from(await file.arrayBuffer());
      const { secureUrl, publicId } = await uploadImage(buffer, "profiles");
      update.logoUrl = secureUrl;
      update.logoPublicId = publicId;
    } else if (removeLogo) {
      const current = await getStoreSettings();
      if (current.logoPublicId) await deleteByPublicId(current.logoPublicId);
      update.logoUrl = null;
      update.logoPublicId = null;
    }

    const saved = await updateStoreSettings(update);
    return ok(saved);
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[SETTINGS_PUT]", error);
    return serverError("Could not update store settings.");
  }
}
