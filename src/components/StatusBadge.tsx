import { CheckCircle2, Clock, XCircle, AlertCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toUpperCase();

  if (normalized === 'CONFIRMED' || normalized === 'AVAILABLE' || normalized === 'ACTIVE') {
    return (
      <span className="status-label success">
        <CheckCircle2 size={14} />
        <span>{normalized === 'AVAILABLE' ? 'Available' : normalized === 'ACTIVE' ? 'Active' : 'Confirmed'}</span>
      </span>
    );
  }

  if (normalized === 'PENDING') {
    return (
      <span className="status-label warning">
        <Clock size={14} />
        <span>Pending</span>
      </span>
    );
  }

  if (normalized === 'OCCUPIED') {
    return (
      <span className="status-label warning">
        <AlertCircle size={14} />
        <span>Occupied</span>
      </span>
    );
  }

  if (normalized === 'CANCELLED' || normalized === 'INACTIVE') {
    return (
      <span className="status-label danger">
        <XCircle size={14} />
        <span>{normalized === 'INACTIVE' ? 'Inactive' : 'Cancelled'}</span>
      </span>
    );
  }

  return (
    <span className="status-label neutral">
      <CheckCircle2 size={14} />
      <span>{normalized === 'COMPLETED' ? 'Completed' : status}</span>
    </span>
  );
}
