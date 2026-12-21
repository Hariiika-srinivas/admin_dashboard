import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  facultyCodeToAuthEmail,
  formatHumanError,
  provisionPortalAuthAccount,
  usnToAuthEmail,
} from '../../lib/firebase';
import {
  createFacultyMember,
  registerStudentRecord,
  updateFacultyByAdmin,
  updateStudentByAdmin,
} from '../../services/firestoreService';
import { hashPasswordApi } from '../../services/apiClient';
import type {
  ClassSection,
  Department,
  FacultyMember,
  StudentRecord,
} from '../../types/attendance';

interface StudentModalProps {
  student: StudentRecord | null;
  departments: Department[];
  classes: ClassSection[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AdminStudentModal({
  student,
  departments,
  classes,
  onClose,
  onSaved,
}: StudentModalProps) {
  const [usn, setUsn] = useState(student?.usn || '');
  const [fullName, setFullName] = useState(student?.fullName || '');
  const [departmentId, setDepartmentId] = useState(student?.departmentId || departments[0]?.id || '');
  const [classId, setClassId] = useState(
    student?.classId ||
      classes.find((c) => c.departmentId === (student?.departmentId || departments[0]?.id))?.id ||
      classes[0]?.id ||
      '',
  );
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deptClasses = classes.filter((c) => c.departmentId === departmentId);
  const visibleClasses = deptClasses.length > 0 ? deptClasses : classes;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      setError('Student full name must be at least 2 characters.');
      return;
    }
    if (!departmentId || !classId) {
      setError('Please select both a department and a class.');
      return;
    }

    setSaving(true);
    try {
      if (student) {
        await updateStudentByAdmin(student.id, {
          fullName: cleanName,
          departmentId,
          classId,
          uid: student.uid || '',
        });
        onSaved(`Updated student ${cleanName} (${student.usn}). Changes reflect live in the Student Portal.`);
        onClose();
        return;
      }

      const cleanUsn = usn.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{3,32}$/.test(cleanUsn)) {
        setError('USN must be 3–32 letters or numbers (no spaces), e.g., 3BR24CS076.');
        return;
      }
      if (!email.trim().includes('@')) {
        setError('Please enter a valid student contact email address.');
        return;
      }
      if (phone.trim().length < 7 || phone.trim().length > 24) {
        setError('Phone number must be between 7 and 24 characters.');
        return;
      }
      if (password.length < 6) {
        setError('Please set a login password of at least 6 characters for this student.');
        return;
      }

      // 1. Provision real Firebase Auth account (<usn>@student.vericampus.edu) without signing Admin out
      const authEmail = usnToAuthEmail(cleanUsn);
      const { uid } = await provisionPortalAuthAccount(authEmail, password, cleanName);
      const passwordHash = await hashPasswordApi(password).catch(() => undefined);

      // 2. Write Firestore student record + private contact + students_by_uid link
      await registerStudentRecord({
        uid,
        usn: cleanUsn,
        fullName: cleanName,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        departmentId,
        classId,
        passwordHash,
      });

      onSaved(
        `Added ${cleanName} (${cleanUsn}). They can sign in right now on the Student Portal using USN "${cleanUsn}" and the password you set.`,
      );
      onClose();
    } catch (err) {
      setError(formatHumanError(err, 'Could not save student record.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-[#111C33] border border-slate-700 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">
              {student ? `Edit Student (${student.usn})` : 'Add New Student'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {student
                ? 'Updates sync instantly to the Student and Faculty portals.'
                : 'Creates the student record and activates USN + password login automatically.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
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
          {!student && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Student USN</label>
              <input
                type="text"
                placeholder="e.g., 3BR24CS076"
                value={usn}
                onChange={(e) => setUsn(e.target.value.toUpperCase())}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm font-mono uppercase text-white focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              placeholder="e.g., Aarav Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Department</label>
              <select
                value={departmentId}
                onChange={(e) => {
                  const nextDept = e.target.value;
                  setDepartmentId(nextDept);
                  const firstCls = classes.find((c) => c.departmentId === nextDept);
                  if (firstCls) setClassId(firstCls.id);
                }}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs sm:text-sm text-white"
                required
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.departmentName} ({d.departmentCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Class / Section</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs sm:text-sm text-white"
                required
              >
                {visibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Year {c.year} · Sem {c.semester} · Sec {c.section}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!student && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Contact Email</label>
                  <input
                    type="email"
                    placeholder="student@college.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm font-mono text-white focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Student Portal Password
                </label>
                <input
                  type="password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
                  required
                />
                <p className="text-[11px] text-slate-400">
                  Share this password with the student so they can sign in with their USN.
                </p>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {student ? 'Save Changes' : 'Add Student & Enable Login'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface FacultyModalProps {
  faculty: FacultyMember | null;
  departments: Department[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AdminFacultyModal({
  faculty,
  departments,
  onClose,
  onSaved,
}: FacultyModalProps) {
  const [facultyCode, setFacultyCode] = useState(faculty?.facultyCode || '');
  const [fullName, setFullName] = useState(faculty?.fullName || '');
  const [departmentId, setDepartmentId] = useState(faculty?.departmentId || departments[0]?.id || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = fullName.trim();
    const cleanCode = facultyCode.trim().toUpperCase();
    if (cleanName.length < 2) {
      setError('Faculty full name must be at least 2 characters.');
      return;
    }
    if (!departmentId) {
      setError('Please select a department.');
      return;
    }

    setSaving(true);
    try {
      if (faculty) {
        const cleanEmail = email.trim().toLowerCase();
        await updateFacultyByAdmin(faculty.id, {
          fullName: cleanName,
          facultyCode: cleanCode || faculty.facultyCode,
          departmentId,
          uid: faculty.uid || '',
          ...(cleanEmail ? { email: cleanEmail } : {}),
        });
        onSaved(`Updated faculty member ${cleanName}. Changes reflect live in the Faculty Portal.`);
        onClose();
        return;
      }

      if (!/^[A-Z0-9_-]{3,32}$/.test(cleanCode)) {
        setError('Faculty ID must be 3–32 letters or numbers (no spaces), e.g., FAC001.');
        return;
      }
      if (!email.trim().includes('@')) {
        setError('Please enter a valid institutional email address.');
        return;
      }
      if (password.length < 6) {
        setError('Please set a login password of at least 6 characters for this faculty member.');
        return;
      }

      // 1. Provision real Firebase Auth account (<facultycode>@faculty.vericampus.edu) without signing Admin out
      const authEmail = facultyCodeToAuthEmail(cleanCode);
      const { uid } = await provisionPortalAuthAccount(authEmail, password, cleanName);
      const passwordHash = await hashPasswordApi(password).catch(() => undefined);

      // 2. Write Firestore faculty record + private contact + faculty_by_uid link
      await createFacultyMember({
        fullName: cleanName,
        facultyCode: cleanCode,
        email: email.trim().toLowerCase(),
        departmentId,
        passwordHash,
        uid,
      });

      onSaved(
        `Added ${cleanName} (${cleanCode}). They can sign in right now on the Faculty Portal using Faculty ID "${cleanCode}" and the password you set.`,
      );
      onClose();
    } catch (err) {
      setError(formatHumanError(err, 'Could not save faculty record.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-[#111C33] border border-slate-700 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">
              {faculty ? `Edit Faculty (${faculty.facultyCode || faculty.id})` : 'Add New Faculty'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {faculty
                ? 'Updates sync instantly to the Faculty Portal.'
                : 'Creates the faculty record and activates Faculty ID + password login automatically.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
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
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Faculty ID</label>
            <input
              type="text"
              placeholder="e.g., FAC001"
              value={facultyCode}
              disabled={Boolean(faculty)}
              onChange={(e) => setFacultyCode(e.target.value.toUpperCase())}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 disabled:opacity-60 text-sm font-mono uppercase text-white focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              placeholder="e.g., Dr. Anita Rao"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Department</label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs sm:text-sm text-white"
              required
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.departmentName} ({d.departmentCode})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Institutional Email {faculty ? '(optional update)' : ''}
            </label>
            <input
              type="email"
              placeholder="faculty@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
              required={!faculty}
            />
          </div>

          {!faculty && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Faculty Portal Password
              </label>
              <input
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
                required
              />
              <p className="text-[11px] text-slate-400">
                Share this password with the faculty member so they can sign in with their Faculty ID.
              </p>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {faculty ? 'Save Changes' : 'Add Faculty & Enable Login'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
