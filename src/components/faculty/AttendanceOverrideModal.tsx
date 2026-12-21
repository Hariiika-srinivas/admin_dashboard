import { useState, type FormEvent } from 'react';
import { CheckCircle2, ClipboardEdit, Loader2, X } from 'lucide-react';
import { manualCorrectAttendance } from '../../services/firestoreService';
import { formatHumanError } from '../../lib/firebase';
import type {
  AttendanceRecord,
  AttendanceSession,
  StudentRecord,
} from '../../types/attendance';

interface AttendanceOverrideModalProps {
  student: StudentRecord;
  session: AttendanceSession;
  subjectLabel: string;
  existingRecord?: AttendanceRecord;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const STATUS_OPTIONS: Array<{
  value: 'PRESENT' | 'EXCUSED' | 'ABSENT';
  label: string;
  description: string;
  activeClass: string;
}> = [
  {
    value: 'PRESENT',
    label: 'Present',
    description: 'Counts toward attendance % (e.g., genuine technical issue)',
    activeClass: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300',
  },
  {
    value: 'EXCUSED',
    label: 'Excused',
    description: 'Approved leave, medical, or official duty',
    activeClass: 'border-amber-500/60 bg-amber-500/15 text-amber-300',
  },
  {
    value: 'ABSENT',
    label: 'Absent',
    description: 'Removes present credit for this lecture',
    activeClass: 'border-rose-500/60 bg-rose-500/15 text-rose-300',
  },
];

export function AttendanceOverrideModal({
  student,
  session,
  subjectLabel,
  existingRecord,
  onClose,
  onSaved,
}: AttendanceOverrideModalProps) {
  const [status, setStatus] = useState<'PRESENT' | 'EXCUSED' | 'ABSENT'>(
    existingRecord?.status === 'EXCUSED'
      ? 'EXCUSED'
      : existingRecord?.status === 'ABSENT'
        ? 'ABSENT'
        : 'PRESENT',
  );
  const [reason, setReason] = useState(existingRecord?.correctionReason || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanReason = reason.trim();
    if (cleanReason.length < 4) {
      setError('Please enter a genuine reason (at least 4 characters) for changing attendance.');
      return;
    }
    if (cleanReason.length > 300) {
      setError('Please keep the reason within 300 characters.');
      return;
    }
    setSaving(true);
    try {
      await manualCorrectAttendance({
        studentId: student.id,
        studentUid: student.uid || '',
        sessionId: session.id,
        classId: session.classId,
        subjectId: session.subjectId,
        status,
        reason: cleanReason,
      });
      onSaved(
        `Updated ${student.fullName} (${student.usn}) to ${status} for ${subjectLabel}.`,
      );
      onClose();
    } catch (err) {
      setError(formatHumanError(err, 'Could not update attendance. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#111C33] border border-slate-700 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400">
              <ClipboardEdit className="w-4 h-4" />
              Edit Attendance Record
            </div>
            <h3 className="text-lg font-bold text-white mt-1">{student.fullName}</h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              {student.usn} · {subjectLabel} · {session.sessionDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit attendance window"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-300">Attendance Status</span>
            <div className="space-y-2">
              {STATUS_OPTIONS.map((opt) => {
                const selected = status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      selected
                        ? opt.activeClass
                        : 'border-slate-700/80 bg-[#0B1325] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{opt.label}</span>
                      {selected && <CheckCircle2 className="w-4 h-4" />}
                    </div>
                    <p className="text-[11px] opacity-80 mt-0.5">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="override-reason"
              className="block text-xs font-medium text-slate-300"
            >
              Reason for Manual Update <span className="text-rose-400">*</span>
            </label>
            <textarea
              id="override-reason"
              rows={3}
              maxLength={300}
              required
              placeholder="e.g., Genuine technical issue during QR scan; student was physically present."
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1325] border border-slate-700 focus:border-blue-500 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-500 resize-none"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Saved permanently in the shared audit log.</span>
              <span className="font-mono">{reason.trim().length}/300</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Attendance Update
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
