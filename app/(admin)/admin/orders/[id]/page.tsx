import OrderDetail from "./_components/order-detail";

export default function AdminOrderDetailPage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <div className="mx-auto mt-2 w-full min-w-0 flex-1 p-4">
      <OrderDetail id={params.id} />
    </div>
  );
}
