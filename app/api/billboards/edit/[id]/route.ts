import { db } from "@/lib/db";
import { uploadToCloudinary, deleteFromCloudinary } from "@/lib/cloudinary";
import { auth } from "@clerk/nextjs";
import { NextResponse } from "next/server";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    const billboard = await db.billboard.findUnique({ where: { id } });

    if (!billboard) {
      return NextResponse.json(
        { error: "Billboard not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(billboard);
  } catch (error) {
    console.error("[BILLBOARD_GET_BY_ID]", error);
    return NextResponse.json(
      { error: "Error getting billboard" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const { userId } = auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file: File | null = formData.get("file") as File;
    const requestData = formData.get("billboard") as string;
    const title = JSON.parse(requestData);

    if (!title || title.length < 4) {
      return NextResponse.json(
        { error: "Missing required fields." },
        { status: 400 }
      );
    }

    let newImageURL: string | undefined;

    if (file && file instanceof File && file.name) {
      const buffer = Buffer.from(await file.arrayBuffer());
      newImageURL = await uploadToCloudinary(buffer, "billboards");
    }

    const updateData: { billboard: string; imageURL?: string } = {
      billboard: title,
    };

    if (newImageURL) {
      updateData.imageURL = newImageURL;
    }

    const billboard = await db.billboard.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ billboard, msg: "Successful edit billboard" });
  } catch (error) {
    console.error("[BILLBOARD_EDIT_PUT]", error);
    return NextResponse.json(
      { error: "Error editing billboard" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const { userId } = auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Fetch the billboard to get its image URL before deleting
    const billboard = await db.billboard.findUnique({
      where: { id },
      select: { imageURL: true },
    });

    // Delete the DB record
    await db.billboard.delete({ where: { id } });

    // Delete the image from Cloudinary (best-effort)
    if (billboard?.imageURL) {
      await deleteFromCloudinary(billboard.imageURL);
    }

    return NextResponse.json({ message: "Billboard deleted successfully" });
  } catch (error) {
    console.error("[BILLBOARD_DELETE]", error);
    return NextResponse.json(
      { error: "Error deleting billboard" },
      { status: 500 }
    );
  }
}
