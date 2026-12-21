import { useEffect, useState, type FormEvent } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Loader2, X } from 'lucide-react';
import {
  db,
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
  const [linkedUid, setLinkedUid] = useState(student?.uid || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    let active = true;
    void getDoc(doc(db, 'students', student.id, 'private', 'contact'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as { email?: string; phone?: string };
        if (data.email) setEmail(data.email);
        if (data.phone) setPhone(data.phone);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [student]);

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
        let nextUid = linkedUid.trim();
        let passwordHash: string | undefined;

        // If Admin enters a password while editing, provision/link the USN login account right away
        if (password.trim()) {
          if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
          }
          const authEmail = usnToAuthEmail(student.usn);
          const provisioned = await provisionPortalAuthAccount(authEmail, password, cleanName);
          nextUid = provisioned.uid;
          passwordHash = await hashPasswordApi(password).catch(() => undefined);
        }

        await updateStudentByAdmin(student.id, {
          fullName: cleanName,
          departmentId,
          classId,
          uid: nextUid,
          ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        });
        onSaved(
          nextUid
            ? `Updated ${cleanName} (${student.usn}) and synced their Student Portal login.`
            : `Updated ${cleanName} (${student.usn}). Remember to set a password to link their USN login.`,
        );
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

      const authEmail = usnToAuthEmail(cleanUsn);
      const { uid } = await provisionPortalAuthAccount(authEmail, password, cleanName);
      const passwordHash = await hashPasswordApi(password).catch(() => undefined);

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
                ? 'Updates sync live to the Student and Faculty portals. Enter a password below if login is not linked yet.'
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Contact Email</label>
              <input
                type="email"
                placeholder="student@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
                required={!student}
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
                required={!student}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {student
                ? student.uid
                  ? 'Re-sync USN Login Password (optional)'
                  : 'Create & Link USN Login Password (recommended)'
                : 'Student Portal Password'}
            </label>
            <input
              type="password"
              placeholder={student ? 'Enter password to create or link login' : 'At least 6 characters'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
              required={!student}
            />
            <p className="text-[11px] text-slate-400">
              {student
                ? `Links ${(student.usn || '').toLowerCase()}@student.vericampus.edu so the student sees live updates immediately.`
                : 'Share this password with the student so they can sign in with their USN.'}
            </p>
          </div>

          {student && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400">
                Linked Firebase Auth UID (advanced)
              </label>
              <input
                type="text"
                placeholder="Auto-filled when password is set"
                value={linkedUid}
                onChange={(e) => setLinkedUid(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-800 text-xs font-mono text-slate-300 focus:border-blue-500 focus:outline-none"
              />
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
              {student ? 'Save & Sync Changes' : 'Add Student & Enable Login'}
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
  const [linkedUid, setLinkedUid] = useState(faculty?.uid || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!faculty) return;
    let active = true;
    void getDoc(doc(db, 'faculty', faculty.id, 'private', 'contact'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as { email?: string };
        if (data.email) setEmail(data.email);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [faculty]);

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
        let nextUid = linkedUid.trim();
        let passwordHash: string | undefined;
        const codeForLogin = cleanCode || faculty.facultyCode || '';

        if (password.trim()) {
          if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
          }
          if (!codeForLogin) {
            setError('Please enter a Faculty ID (e.g., FAC001) before creating a login.');
            return;
          }
          const authEmail = facultyCodeToAuthEmail(codeForLogin);
          const provisioned = await provisionPortalAuthAccount(authEmail, password, cleanName);
          nextUid = provisioned.uid;
          passwordHash = await hashPasswordApi(password).catch(() => undefined);
        }

        const cleanEmail = email.trim().toLowerCase();
        await updateFacultyByAdmin(faculty.id, {
          fullName: cleanName,
          facultyCode: codeForLogin || undefined,
          departmentId,
          uid: nextUid,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        });
        onSaved(
          nextUid
            ? `Updated ${cleanName} and synced their Faculty Portal login.`
            : `Updated ${cleanName}. Remember to set a Faculty ID and password to link their login.`,
        );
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

      const authEmail = facultyCodeToAuthEmail(cleanCode);
      const { uid } = await provisionPortalAuthAccount(authEmail, password, cleanName);
      const passwordHash = await hashPasswordApi(password).catch(() => undefined);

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
                ? 'Updates sync live to the Faculty Portal. Enter a password below if login is not linked yet.'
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
              disabled={Boolean(faculty?.facultyCode)}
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

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {faculty
                ? faculty.uid
                  ? 'Re-sync Faculty ID Login Password (optional)'
                  : 'Create & Link Faculty ID Login Password (recommended)'
                : 'Faculty Portal Password'}
            </label>
            <input
              type="password"
              placeholder={faculty ? 'Enter password to create or link login' : 'At least 6 characters'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-sm text-white focus:border-blue-500 focus:outline-none"
              required={!faculty}
            />
            <p className="text-[11px] text-slate-400">
              {faculty
                ? `Links ${(facultyCode || faculty.facultyCode || 'facultyid').toLowerCase()}@faculty.vericampus.edu so the teacher sees live updates immediately.`
                : 'Share this password with the faculty member so they can sign in with their Faculty ID.'}
            </p>
          </div>

          {faculty && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400">
                Linked Firebase Auth UID (advanced)
              </label>
              <input
                type="text"
                placeholder="Auto-filled when password is set"
                value={linkedUid}
                onChange={(e) => setLinkedUid(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-800 text-xs font-mono text-slate-300 focus:border-blue-500 focus:outline-none"
              />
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
              {faculty ? 'Save & Sync Changes' : 'Add Faculty & Enable Login'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
