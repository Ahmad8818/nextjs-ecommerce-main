import ReturnDetail from "../_components/return-detail";

export default function ReturnDetailPage({ params }: { params: { id: string } }) {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <ReturnDetail id={params.id} />
    </div>
  );
}
