import React from "react";
import NewCategorie from "../../_components/new-categorie";
import TitleHeader from "@/app/(admin)/_components/title-header";

const EditCategoryPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader title="Edit category" description="Edit a category" backUrl="/admin/categories" backLabel="Back to Categories" />
      <NewCategorie />
    </div>
  );
};

export default EditCategoryPage;
