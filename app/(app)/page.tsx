export default function MyReferralsPage() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">My referrals</h1>
      <p className="mt-1 text-slate-600">Follow the people you referred to Taller.</p>

      <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="font-medium">No referrals yet</p>
        <p className="mt-1 text-sm text-slate-600">
          When you refer someone with &ldquo;Refer someone new&rdquo;, they will show up here.
        </p>
      </div>
    </section>
  );
}
