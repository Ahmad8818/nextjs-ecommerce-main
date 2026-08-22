import { db } from "@/lib/db";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { auth } from "@clerk/nextjs";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { userId } = auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file: File | null = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const imageURL = await uploadToCloudinary(buffer, "billboards");

    const requestData = formData.get("billboard") as string;
    const title = JSON.parse(requestData);

    if (!title || title.length < 4) {
      return NextResponse.json(
        { error: "Missing required fields." },
        { status: 400 }
      );
    }

    const billboard = await db?.billboard.create({
      data: {
        billboard: title,
        imageURL, // full Cloudinary URL
      },
    });

    return NextResponse.json({ msg: "Successful create billboard", billboard });
  } catch (error) {
    console.error("[BILLBOARD_POST]", error);
    return NextResponse.json(
      { error: "Error creating billboard" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const billboards = await db.billboard.findMany();
    return NextResponse.json(billboards);
  } catch (error) {
    console.error("[BILLBOARD_GET]", error);
    return NextResponse.json(
      { error: "Error getting billboards." },
      { status: 500 }
    );
  }
}
