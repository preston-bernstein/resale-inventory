"use client";

import { BOOK_CONDITIONS, CLOTHING_CONDITIONS } from '@/lib/constants';

interface DashboardData {
  held_count: number;
  held_acquisition_cost: number;
  by_condition: Record<string, number>;
  by_status: Record<string, number>;
  by_category: {
    book: { count: number; acquisition_cost: number };
    clothing: { count: number; acquisition_cost: number };
  };
}

interface DashboardProps {
  data: DashboardData;
}

const CARD_CLASS = "rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 p-4";
const STATUS_ORDER = ["Unlisted", "Listed", "Sale Pending", "Sold", "Removed", "Donated", "Discarded"];

const COLUMN_TITLE_CLASS = "text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2";

interface CategoryColumnProps {
  title: string;
  stats: { count: number; acquisition_cost: number };
}

function CategoryColumn({ title, stats }: CategoryColumnProps) {
  return (
    <div>
      <h3 className={COLUMN_TITLE_CLASS}>{title}</h3>
      <dl className="space-y-2">
        <div className="flex justify-between text-sm">
          <dt className="text-gray-600 dark:text-gray-400">Count</dt>
          <dd className="font-medium text-gray-900 dark:text-gray-100">{stats.count}</dd>
        </div>
        <div className="flex justify-between text-sm">
          <dt className="text-gray-600 dark:text-gray-400">Acquisition Cost</dt>
          <dd className="font-medium text-gray-900 dark:text-gray-100">
            ${formatCurrency(stats.acquisition_cost)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function CountList({ order, counts }: { order: readonly string[]; counts: Record<string, number> }) {
  return (
    <dl className="space-y-2">
      {order.map((name) => (
        <div key={name} className="flex justify-between text-sm">
          <dt className="text-gray-600 dark:text-gray-400">{name}</dt>
          <dd className="font-medium text-gray-900 dark:text-gray-100">{counts[name]}</dd>
        </div>
      ))}
    </dl>
  );
}

interface ConditionColumnProps {
  title: string;
  order: readonly string[];
  counts: Record<string, number>;
}

function ConditionColumn({ title, order, counts }: ConditionColumnProps) {
  return (
    <div>
      <h3 className={COLUMN_TITLE_CLASS}>{title}</h3>
      <CountList order={order} counts={counts} />
    </div>
  );
}

function formatCurrency(cents: number): string {
  return (cents / 100).toFixed(2);
}

function SummaryCard({ title, value }: { title: string; value: React.ReactNode }) {
  return (
    <div className={CARD_CLASS}>
      <h2 className="text-sm font-semibold text-gray-600 dark:text-gray-400 mb-2">{title}</h2>
      <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">{value}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={CARD_CLASS}>
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{title}</h2>
      {children}
    </div>
  );
}

export default function Dashboard({ data }: DashboardProps) {
  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4">
        <SummaryCard title="Items Held" value={data.held_count} />
        <SummaryCard title="Acquisition Cost (Held)" value={`$${formatCurrency(data.held_acquisition_cost)}`} />
      </div>

      <Section title="By Category">
        <div className="grid grid-cols-2 gap-4">
          <CategoryColumn title="Books" stats={data.by_category.book} />
          <CategoryColumn title="Clothing" stats={data.by_category.clothing} />
        </div>
      </Section>

      <Section title="By Condition">
        <div className="grid grid-cols-2 gap-4">
          <ConditionColumn title="Books" order={BOOK_CONDITIONS} counts={data.by_condition} />
          <ConditionColumn title="Clothing" order={CLOTHING_CONDITIONS} counts={data.by_condition} />
        </div>
      </Section>

      <Section title="By Status">
        <CountList order={STATUS_ORDER} counts={data.by_status} />
      </Section>
    </div>
  );
}
