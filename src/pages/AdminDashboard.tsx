import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardEdit,
  Copy,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, formatHumanError } from '../lib/firebase';
import {
  deleteFacultyMember,
  deleteStudentRecord,
  toggleFacultyStatus,
  toggleStudentStatus,
} from '../services/firestoreService';
import { AdminAcademicTab } from '../components/admin/AdminAcademicTab';
import {
  AdminFacultyModal,
  AdminStudentModal,
} from '../components/admin/AdminEntityModals';
import { AttendanceOverrideModal } from '../components/faculty/AttendanceOverrideModal';
import type {
  AttendanceRecord,
  AttendanceSession,
  ClassSection,
  Classroom,
  Department,
  FacultyMember,
  StudentRecord,
  SubjectRecord,
  TimetableSlot,
} from '../types/attendance';

type AdminTab = 'overview' | 'students' | 'faculty' | 'timetable' | 'attendance';

export function AdminDashboard() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [faculty, setFaculty] = useState<FacultyMember[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [studentSearch, setStudentSearch] = useState('');
  const [facultySearch, setFacultySearch] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [attendanceClassFilter, setAttendanceClassFilter] = useState('ALL');

  const [studentModalTarget, setStudentModalTarget] = useState<{ open: boolean; student: StudentRecord | null }>({
    open: false,
    student: null,
  });
  const [facultyModalTarget, setFacultyModalTarget] = useState<{ open: boolean; faculty: FacultyMember | null }>({
    open: false,
    faculty: null,
  });
  const [overrideTarget, setOverrideTarget] = useState<{
    student: StudentRecord;
    session: AttendanceSession;
    existingRecord?: AttendanceRecord;
  } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'student'; item: StudentRecord }
    | { kind: 'faculty'; item: FacultyMember }
    | null
  >(null);

  const [studentPortalUrl, setStudentPortalUrl] = useState(() => {
    try {
      return (
        window.localStorage.getItem('vc_student_portal_url') ||
        'https://studentdashboard-beta-nine.vercel.app'
      );
    } catch {
      return 'https://studentdashboard-beta-nine.vercel.app';
    }
  });
  const [facultyPortalUrl, setFacultyPortalUrl] = useState(() => {
    try {
      return (
        window.localStorage.getItem('vc_faculty_portal_url') ||
        'https://facultydashboard-iota.vercel.app'
      );
    } catch {
      return 'https://facultydashboard-iota.vercel.app';
    }
  });

  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleCopySharedConfig = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(firebaseConfig, null, 2));
      setCopiedConfig(true);
      notify('ok', 'Copied firebase-applet-config.json! Paste it into your Student and Faculty repos if they are out of sync.');
      window.setTimeout(() => setCopiedConfig(false), 2500);
    } catch {
      notify('err', 'Could not copy automatically. Please copy firebase-applet-config.json from the project root.');
    }
  };

  const notify = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    if (kind === 'ok') {
      window.setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, 5000);
    }
  };

  // Real-time listeners across all shared collections — every edit reflects instantly in Student & Faculty portals
  useEffect(() => {
    let resolvedCount = 0;
    const markLoaded = () => {
      resolvedCount += 1;
      if (resolvedCount >= 6) setLoading(false);
    };

    const unsubs = [
      onSnapshot(
        collection(db, 'departments'),
        (snap) => {
          setDepartments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Department, 'id'>) })));
          markLoaded();
        },
        () => markLoaded(),
      ),
      onSnapshot(
        collection(db, 'classes'),
        (snap) => {
          setClasses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClassSection, 'id'>) })));
          markLoaded();
        },
        () => markLoaded(),
      ),
      onSnapshot(
        collection(db, 'classrooms'),
        (snap) => {
          setClassrooms(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Classroom, 'id'>) })));
          markLoaded();
        },
        () => markLoaded(),
      ),
      onSnapshot(
        collection(db, 'faculty'),
        (snap) => {
          setFaculty(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<FacultyMember, 'id'>) }))
              .sort((a, b) => a.fullName.localeCompare(b.fullName)),
          );
          markLoaded();
        },
        () => markLoaded(),
      ),
      onSnapshot(
        collection(db, 'students'),
        (snap) => {
          setStudents(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }))
              .sort((a, b) => a.usn.localeCompare(b.usn)),
          );
          markLoaded();
        },
        () => markLoaded(),
      ),
      onSnapshot(
        collection(db, 'subjects'),
        (snap) => {
          setSubjects(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubjectRecord, 'id'>) })));
          markLoaded();
        },
        () => markLoaded(),
      ),
      onSnapshot(collection(db, 'timetable'), (snap) => {
        setTimetable(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TimetableSlot, 'id'>) })));
      }),
      onSnapshot(collection(db, 'attendance_sessions'), (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceSession, 'id'>) }))
          .sort((a, b) => `${b.sessionDate} ${b.startTime}`.localeCompare(`${a.sessionDate} ${a.startTime}`));
        setSessions(list);
        setSelectedSessionId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0]?.id || ''));
      }),
      onSnapshot(collection(db, 'attendance_records'), (snap) => {
        setRecords(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })));
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  const deptById = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const facById = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);

  const classLabel = (classId: string) => {
    const c = classById.get(classId);
    if (!c) return 'Class';
    const d = deptById.get(c.departmentId);
    return `${d?.departmentCode || 'DEPT'} · Y${c.year} S${c.semester} (${c.section})`;
  };

  const subjectLabel = (subjectId: string) => {
    const s = subjectById.get(subjectId);
    return s ? `${s.subjectName} (${s.subjectCode})` : 'Subject';
  };

  const conductedSessions = useMemo(
    () => sessions.filter((s) => s.status !== 'CANCELLED'),
    [sessions],
  );

  const studentStatsMap = useMemo(() => {
    const map = new Map<string, { conducted: number; attended: number; percentage: number }>();
    students.forEach((stu) => {
      const stuSessions = conductedSessions.filter((s) => s.classId === stu.classId);
      const sessionIds = new Set(stuSessions.map((s) => s.id));
      const attended = records.filter(
        (r) => r.studentId === stu.id && sessionIds.has(r.sessionId) && (r.status === 'PRESENT' || r.status === 'EXCUSED'),
      ).length;
      const conducted = stuSessions.length;
      map.set(stu.id, {
        conducted,
        attended,
        percentage: conducted > 0 ? Math.round((attended / conducted) * 100) : 0,
      });
    });
    return map;
  }, [students, conductedSessions, records]);

  const overallAttendancePct = useMemo(() => {
    let totalExp = 0;
    let totalAtt = 0;
    students
      .filter((s) => s.status === 'ACTIVE')
      .forEach((s) => {
        const st = studentStatsMap.get(s.id);
        if (st) {
          totalExp += st.conducted;
          totalAtt += st.attended;
        }
      });
    return totalExp > 0 ? Math.round((totalAtt / totalExp) * 100) : 0;
  }, [students, studentStatsMap]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) => s.usn.toLowerCase().includes(q) || s.fullName.toLowerCase().includes(q),
    );
  }, [students, studentSearch]);

  const filteredFaculty = useMemo(() => {
    const q = facultySearch.trim().toLowerCase();
    if (!q) return faculty;
    return faculty.filter(
      (f) =>
        f.fullName.toLowerCase().includes(q) ||
        (f.facultyCode || '').toLowerCase().includes(q),
    );
  }, [faculty, facultySearch]);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId],
  );

  const sessionStudents = useMemo(() => {
    if (!selectedSession) return [];
    return students.filter((s) => s.classId === selectedSession.classId);
  }, [students, selectedSession]);

  const sessionRecordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    if (!selectedSession) return map;
    records
      .filter((r) => r.sessionId === selectedSession.id)
      .forEach((r) => map.set(r.studentId, r));
    return map;
  }, [records, selectedSession]);

  const handleToggleStudent = async (stu: StudentRecord) => {
    const next = stu.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyId(stu.id);
    try {
      await toggleStudentStatus(stu.id, next);
      notify(
        'ok',
        `${stu.fullName} (${stu.usn}) is now ${next}. Reflected live in the Student Portal.`,
      );
    } catch (err) {
      notify('err', formatHumanError(err, 'Could not update student status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFaculty = async (fac: FacultyMember) => {
    const next = fac.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyId(fac.id);
    try {
      await toggleFacultyStatus(fac.id, next);
      notify(
        'ok',
        `${fac.fullName} is now ${next}. Reflected live in the Faculty Portal.`,
      );
    } catch (err) {
      notify('err', formatHumanError(err, 'Could not update faculty status.'));
    } finally {
      setBusyId(null);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.item.id);
    try {
      if (confirmDelete.kind === 'student') {
        await deleteStudentRecord(confirmDelete.item.id, confirmDelete.item.uid);
        notify('ok', `Deleted student ${confirmDelete.item.fullName} (${confirmDelete.item.usn}).`);
      } else {
        await deleteFacultyMember(confirmDelete.item.id, confirmDelete.item.uid);
        notify('ok', `Deleted faculty member ${confirmDelete.item.fullName}.`);
      }
      setConfirmDelete(null);
    } catch (err) {
      notify('err', formatHumanError(err, 'Could not delete record.'));
    } finally {
      setBusyId(null);
    }
  };

  const savePortalUrl = (kind: 'student' | 'faculty', value: string) => {
    if (kind === 'student') {
      setStudentPortalUrl(value);
      try {
        window.localStorage.setItem('vc_student_portal_url', value);
      } catch {
        // ignore
      }
    } else {
      setFacultyPortalUrl(value);
      try {
        window.localStorage.setItem('vc_faculty_portal_url', value);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-blue-400 font-medium">
            <ShieldCheck className="w-4 h-4" />
            <span>Administrator Control Console</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">Live Sync Active</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            VeriCampus Admin Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Every student, faculty, subject, timetable, and attendance change syncs automatically to the deployed Student and Faculty portals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setStudentModalTarget({ open: true, student: null })}
            disabled={departments.length === 0 || classes.length === 0}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Student
          </button>
          <button
            type="button"
            onClick={() => setFacultyModalTarget({ open: true, faculty: null })}
            disabled={departments.length === 0}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-50 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Faculty
          </button>
        </div>
      </section>

      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-3 ${
            toast.kind === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {toast.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{toast.text}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs — clean, NO clumsy Logs & Security tab */}
      <nav className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { key: 'overview', label: 'Overview', icon: LayoutDashboard },
            { key: 'students', label: `Students (${students.length})`, icon: GraduationCap },
            { key: 'faculty', label: `Faculty (${faculty.length})`, icon: UserCheck },
            { key: 'timetable', label: 'Timetable & Subjects', icon: CalendarClock },
            { key: 'attendance', label: 'Attendance & Overrides', icon: ClipboardEdit },
          ] as Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap border transition-colors ${
                active
                  ? 'bg-blue-600/20 border-blue-500/50 text-blue-300'
                  : 'bg-[#111C33] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-sm text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
          Loading campus records...
        </div>
      ) : (
        <>
          {/* OVERVIEW (No Attendance Sessions list here per earlier user request) */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <GraduationCap className="w-4 h-4 text-blue-400" />
                    Students (Active)
                  </div>
                  <p className="text-3xl font-bold font-mono text-white mt-2">
                    {students.filter((s) => s.status === 'ACTIVE').length}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <UserCheck className="w-4 h-4 text-blue-400" />
                    Faculty (Active)
                  </div>
                  <p className="text-3xl font-bold font-mono text-white mt-2">
                    {faculty.filter((f) => f.status === 'ACTIVE').length}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                    Campus Attendance %
                  </div>
                  <p className="text-3xl font-bold font-mono text-emerald-400 mt-2">
                    {overallAttendancePct}%
                  </p>
                </div>
                <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Building2 className="w-4 h-4 text-blue-400" />
                    Departments
                  </div>
                  <p className="text-3xl font-bold font-mono text-white mt-2">{departments.length}</p>
                </div>
                <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Users className="w-4 h-4 text-blue-400" />
                    Classes / Sections
                  </div>
                  <p className="text-3xl font-bold font-mono text-white mt-2">{classes.length}</p>
                </div>
                <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <BookOpen className="w-4 h-4 text-blue-400" />
                    Subjects &amp; Timetable
                  </div>
                  <p className="text-3xl font-bold font-mono text-white mt-2">
                    {subjects.length} / {timetable.length}
                  </p>
                </div>
              </div>

              {/* Linked Portal URLs for separate deployments */}
              <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-white">Connected Portal Deployments</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Your Admin, Student, and Faculty apps share one database, so changes here appear live on the separately deployed portals. Save their URLs below for quick access.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#0B1325] border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Student Portal URL</span>
                      {studentPortalUrl && (
                        <a
                          href={studentPortalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <input
                      type="url"
                      placeholder="https://your-student-portal.vercel.app"
                      value={studentPortalUrl}
                      onChange={(e) => savePortalUrl('student', e.target.value)}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#111C33] border border-slate-700 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div className="p-4 rounded-xl bg-[#0B1325] border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Faculty Portal URL</span>
                      {facultyPortalUrl && (
                        <a
                          href={facultyPortalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <input
                      type="url"
                      placeholder="https://your-faculty-portal.vercel.app"
                      value={facultyPortalUrl}
                      onChange={(e) => savePortalUrl('faculty', e.target.value)}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#111C33] border border-slate-700 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0B1325] border border-blue-500/25 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-white">Shared Database ID (must match in Student &amp; Faculty GitHub repos)</p>
                    <p className="text-slate-400 font-mono break-all">
                      Project: <span className="text-blue-300">{firebaseConfig.projectId}</span> · Database:{' '}
                      <span className="text-blue-300">{firebaseConfig.firestoreDatabaseId}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopySharedConfig()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {copiedConfig ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedConfig ? 'Copied!' : 'Copy Config JSON'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STUDENTS */}
          {activeTab === 'students' && (
            <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">Manage Students</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Add, edit, restrict, or delete students. New students get an instant USN + password login for the Student Portal.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search USN or name..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="w-48 sm:w-56 min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setStudentModalTarget({ open: true, student: null })}
                    disabled={departments.length === 0 || classes.length === 0}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Add Student
                  </button>
                </div>
              </div>

              {filteredStudents.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  No students found. Add a department and class first, then click Add Student.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs">
                        <th className="py-3 pr-4 font-medium">USN</th>
                        <th className="py-3 pr-4 font-medium">Name</th>
                        <th className="py-3 pr-4 font-medium">Class</th>
                        <th className="py-3 pr-4 font-medium">Login Link</th>
                        <th className="py-3 pr-4 font-medium text-right">Attendance %</th>
                        <th className="py-3 pr-4 font-medium">Status</th>
                        <th className="py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredStudents.map((stu) => {
                        const stats = studentStatsMap.get(stu.id);
                        return (
                          <tr key={stu.id} className="hover:bg-slate-800/30">
                            <td className="py-3 pr-4 font-mono text-white whitespace-nowrap">{stu.usn}</td>
                            <td className="py-3 pr-4 text-slate-200">{stu.fullName}</td>
                            <td className="py-3 pr-4 text-slate-300 whitespace-nowrap">{classLabel(stu.classId)}</td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <span
                                className={`text-xs font-medium ${
                                  stu.uid ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {stu.uid ? 'Linked' : 'Needs Password'}
                              </span>
                            </td>
                            <td className="py-3 pr-4 font-mono text-emerald-400 text-right">
                              {stats ? `${stats.percentage}%` : '0%'}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${
                                  stu.status === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {stu.status}
                              </span>
                            </td>
                            <td className="py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setStudentModalTarget({ open: true, student: stu })}
                                  className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200"
                                  title="Edit student"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === stu.id}
                                  onClick={() => void handleToggleStudent(stu)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-200 inline-flex items-center gap-1"
                                  title={stu.status === 'ACTIVE' ? 'Restrict access' : 'Restore access'}
                                >
                                  <ShieldOff className="w-3.5 h-3.5 text-amber-400" />
                                  {stu.status === 'ACTIVE' ? 'Restrict' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete({ kind: 'student', item: stu })}
                                  className="p-1.5 rounded-lg border border-rose-500/35 hover:bg-rose-500/15 text-rose-400"
                                  title="Delete student"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* FACULTY */}
          {activeTab === 'faculty' && (
            <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">Manage Faculty</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Add, edit, restrict, or delete faculty. New faculty get an instant Faculty ID + password login for the Faculty Portal.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search Faculty ID or name..."
                      value={facultySearch}
                      onChange={(e) => setFacultySearch(e.target.value)}
                      className="w-48 sm:w-56 min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setFacultyModalTarget({ open: true, faculty: null })}
                    disabled={departments.length === 0}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Add Faculty
                  </button>
                </div>
              </div>

              {filteredFaculty.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  No faculty records found. Click Add Faculty to register a teacher.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs">
                        <th className="py-3 pr-4 font-medium">Faculty ID</th>
                        <th className="py-3 pr-4 font-medium">Name</th>
                        <th className="py-3 pr-4 font-medium">Department</th>
                        <th className="py-3 pr-4 font-medium">Login Link</th>
                        <th className="py-3 pr-4 font-medium text-right">Subjects</th>
                        <th className="py-3 pr-4 font-medium">Status</th>
                        <th className="py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredFaculty.map((fac) => {
                        const subCount = subjects.filter((s) => s.facultyId === fac.id).length;
                        return (
                          <tr key={fac.id} className="hover:bg-slate-800/30">
                            <td className="py-3 pr-4 font-mono text-white whitespace-nowrap">
                              {fac.facultyCode || fac.id}
                            </td>
                            <td className="py-3 pr-4 text-slate-200">{fac.fullName}</td>
                            <td className="py-3 pr-4 text-slate-300">
                              {deptById.get(fac.departmentId)?.departmentCode || 'DEPT'}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <span
                                className={`text-xs font-medium ${
                                  fac.uid ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {fac.uid ? 'Linked' : 'Needs Password'}
                              </span>
                            </td>
                            <td className="py-3 pr-4 font-mono text-slate-300 text-right">{subCount}</td>
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${
                                  fac.status === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {fac.status}
                              </span>
                            </td>
                            <td className="py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setFacultyModalTarget({ open: true, faculty: fac })}
                                  className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200"
                                  title="Edit faculty"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === fac.id}
                                  onClick={() => void handleToggleFaculty(fac)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-200 inline-flex items-center gap-1"
                                  title={fac.status === 'ACTIVE' ? 'Restrict access' : 'Restore access'}
                                >
                                  <ShieldOff className="w-3.5 h-3.5 text-amber-400" />
                                  {fac.status === 'ACTIVE' ? 'Restrict' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete({ kind: 'faculty', item: fac })}
                                  className="p-1.5 rounded-lg border border-rose-500/35 hover:bg-rose-500/15 text-rose-400"
                                  title="Delete faculty"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TIMETABLE & ACADEMIC CATALOG */}
          {activeTab === 'timetable' && (
            <AdminAcademicTab
              departments={departments}
              classes={classes}
              classrooms={classrooms}
              faculty={faculty}
              subjects={subjects}
              timetable={timetable}
              onNotify={notify}
            />
          )}

          {/* ATTENDANCE % & ADMIN OVERRIDES */}
          {activeTab === 'attendance' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">Edit Attendance by Lecture Session</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Pick any lecture session conducted by faculty to inspect or manually override a student&apos;s attendance with a required reason.
                    </p>
                  </div>
                  <select
                    value={selectedSessionId}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="min-h-[40px] max-w-md px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                  >
                    {sessions.length === 0 && <option value="">No lecture sessions recorded yet</option>}
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.sessionDate} · {subjectLabel(s.subjectId)} · {facById.get(s.facultyId)?.fullName || 'Faculty'}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedSession && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-xs">
                          <th className="py-2.5 pr-4 font-medium">USN</th>
                          <th className="py-2.5 pr-4 font-medium">Student</th>
                          <th className="py-2.5 pr-4 font-medium">Status</th>
                          <th className="py-2.5 pr-4 font-medium">Notes / Reason</th>
                          <th className="py-2.5 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {sessionStudents.map((stu) => {
                          const rec = sessionRecordMap.get(stu.id);
                          const st = rec?.status || 'ABSENT';
                          return (
                            <tr key={stu.id} className="hover:bg-slate-800/30">
                              <td className="py-2.5 pr-4 font-mono text-white">{stu.usn}</td>
                              <td className="py-2.5 pr-4 text-slate-200">{stu.fullName}</td>
                              <td
                                className={`py-2.5 pr-4 font-semibold ${
                                  st === 'PRESENT'
                                    ? 'text-emerald-400'
                                    : st === 'EXCUSED'
                                      ? 'text-amber-400'
                                      : 'text-rose-400'
                                }`}
                              >
                                {st}
                              </td>
                              <td className="py-2.5 pr-4 text-xs text-slate-400">
                                {rec?.verificationStatus === 'MANUAL_OVERRIDE'
                                  ? `Manual: ${rec.correctionReason || 'Updated'}`
                                  : rec
                                    ? 'Verified'
                                    : 'Not marked'}
                              </td>
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOverrideTarget({
                                      student: stu,
                                      session: selectedSession,
                                      existingRecord: rec,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-200"
                                >
                                  Edit
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <h2 className="text-base font-semibold text-white">Overall Student Attendance %</h2>
                  <select
                    value={attendanceClassFilter}
                    onChange={(e) => setAttendanceClassFilter(e.target.value)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                  >
                    <option value="ALL">All Classes</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {classLabel(c.id)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs">
                        <th className="py-2.5 pr-4 font-medium">USN</th>
                        <th className="py-2.5 pr-4 font-medium">Student</th>
                        <th className="py-2.5 pr-4 font-medium">Class</th>
                        <th className="py-2.5 pr-4 font-medium text-right">Attended / Conducted</th>
                        <th className="py-2.5 font-medium text-right">%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {students
                        .filter((s) => attendanceClassFilter === 'ALL' || s.classId === attendanceClassFilter)
                        .map((s) => {
                          const st = studentStatsMap.get(s.id) || { conducted: 0, attended: 0, percentage: 0 };
                          return (
                            <tr key={s.id} className="hover:bg-slate-800/30">
                              <td className="py-2.5 pr-4 font-mono text-white">{s.usn}</td>
                              <td className="py-2.5 pr-4 text-slate-200">{s.fullName}</td>
                              <td className="py-2.5 pr-4 text-slate-300">{classLabel(s.classId)}</td>
                              <td className="py-2.5 pr-4 font-mono text-slate-300 text-right">
                                {st.attended} / {st.conducted}
                              </td>
                              <td
                                className={`py-2.5 font-mono font-bold text-right ${
                                  st.percentage >= 75
                                    ? 'text-emerald-400'
                                    : st.percentage >= 60
                                      ? 'text-amber-400'
                                      : 'text-rose-400'
                                }`}
                              >
                                {st.percentage}%
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {studentModalTarget.open && (
        <AdminStudentModal
          student={studentModalTarget.student}
          departments={departments}
          classes={classes}
          onClose={() => setStudentModalTarget({ open: false, student: null })}
          onSaved={(msg) => notify('ok', msg)}
        />
      )}

      {facultyModalTarget.open && (
        <AdminFacultyModal
          faculty={facultyModalTarget.faculty}
          departments={departments}
          onClose={() => setFacultyModalTarget({ open: false, faculty: null })}
          onSaved={(msg) => notify('ok', msg)}
        />
      )}

      {overrideTarget && (
        <AttendanceOverrideModal
          student={overrideTarget.student}
          session={overrideTarget.session}
          subjectLabel={subjectLabel(overrideTarget.session.subjectId)}
          existingRecord={overrideTarget.existingRecord}
          onClose={() => setOverrideTarget(null)}
          onSaved={(msg) => notify('ok', msg)}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#111C33] border border-rose-500/40 p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">
              Delete {confirmDelete.kind === 'student' ? 'Student' : 'Faculty Member'}?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              This removes <strong>{confirmDelete.item.fullName}</strong> from the shared database immediately and revokes their access to the {confirmDelete.kind === 'student' ? 'Student' : 'Faculty'} Portal.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.item.id}
                onClick={() => void executeDelete()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                {busyId === confirmDelete.item.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
