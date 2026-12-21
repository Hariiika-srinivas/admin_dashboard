import { useState, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  createClassSection,
  createClassroom,
  createDepartment,
  createSubject,
  createTimetableSlot,
  deleteClassSection,
  deleteClassroom,
  deleteDepartment,
  deleteSubject,
  deleteTimetableSlot,
  updateClassroomGeofence,
  updateSubject,
  updateTimetableSlot,
} from '../../services/firestoreService';
import { formatHumanError } from '../../lib/firebase';
import type {
  ClassSection,
  Classroom,
  Department,
  FacultyMember,
  SubjectRecord,
  TimetableSlot,
} from '../../types/attendance';

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface AdminAcademicTabProps {
  departments: Department[];
  classes: ClassSection[];
  classrooms: Classroom[];
  faculty: FacultyMember[];
  subjects: SubjectRecord[];
  timetable: TimetableSlot[];
  onNotify: (kind: 'ok' | 'err', text: string) => void;
}

export function AdminAcademicTab({
  departments,
  classes,
  classrooms,
  faculty,
  subjects,
  timetable,
  onNotify,
}: AdminAcademicTabProps) {
  const [subTab, setSubTab] = useState<'timetable' | 'subjects' | 'catalog'>('timetable');
  const [busy, setBusy] = useState(false);

  // Department form
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');

  // Class form
  const [clsDeptId, setClsDeptId] = useState(departments[0]?.id || '');
  const [clsYear, setClsYear] = useState(3);
  const [clsSem, setClsSem] = useState(5);
  const [clsSec, setClsSec] = useState('A');

  // Classroom form (supports add & edit GPS geofence)
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState('');
  const [roomFloor, setRoomFloor] = useState('First Floor');
  const [roomLat, setRoomLat] = useState('15.1394');
  const [roomLng, setRoomLng] = useState('76.9214');
  const [roomRadius, setRoomRadius] = useState('50');

  // Subject form (supports add & edit with cascade to timetable)
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subFacultyId, setSubFacultyId] = useState(faculty[0]?.id || '');
  const [subClassId, setSubClassId] = useState(classes[0]?.id || '');

  // Timetable form (supports add & edit)
  const [editingTimetableId, setEditingTimetableId] = useState<string | null>(null);
  const [ttSubjectId, setTtSubjectId] = useState(subjects[0]?.id || '');
  const [ttRoomId, setTtRoomId] = useState(classrooms[0]?.id || '');
  const [ttDay, setTtDay] = useState(1);
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('09:50');

  const deptById = new Map(departments.map((d) => [d.id, d]));
  const classById = new Map(classes.map((c) => [c.id, c]));
  const roomById = new Map(classrooms.map((r) => [r.id, r]));
  const facById = new Map(faculty.map((f) => [f.id, f]));
  const subById = new Map(subjects.map((s) => [s.id, s]));

  const classLabel = (classId: string) => {
    const c = classById.get(classId);
    if (!c) return 'Class';
    const d = deptById.get(c.departmentId);
    return `${d?.departmentCode || 'DEPT'} · Y${c.year} S${c.semester} (${c.section})`;
  };

  const run = async (fn: () => Promise<void>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      onNotify('ok', okMsg);
    } catch (err) {
      onNotify('err', formatHumanError(err, 'Could not complete that action.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddDepartment = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await createDepartment({ departmentName: deptName, departmentCode: deptCode });
      setDeptName('');
      setDeptCode('');
    }, 'Department added.');
  };

  const handleAddClass = (e: FormEvent) => {
    e.preventDefault();
    const targetDept = clsDeptId || departments[0]?.id || '';
    void run(async () => {
      await createClassSection({
        departmentId: targetDept,
        year: Number(clsYear),
        semester: Number(clsSem),
        section: clsSec.trim().toUpperCase() || 'A',
      });
    }, 'Class section added.');
  };

  const resetRoomForm = () => {
    setEditingRoomId(null);
    setRoomName('');
    setRoomFloor('First Floor');
    setRoomLat('15.1394');
    setRoomLng('76.9214');
    setRoomRadius('50');
  };

  const handleSaveRoom = (e: FormEvent) => {
    e.preventDefault();
    if (editingRoomId) {
      void run(async () => {
        await updateClassroomGeofence(editingRoomId, {
          roomName: roomName.trim(),
          floor: roomFloor.trim(),
          latitude: Number(roomLat),
          longitude: Number(roomLng),
          allowedRadiusMeters: Number(roomRadius),
          status: 'ACTIVE',
        });
        resetRoomForm();
      }, 'Classroom geofence updated live.');
      return;
    }
    void run(async () => {
      await createClassroom({
        roomName: roomName.trim(),
        floor: roomFloor.trim(),
        latitude: Number(roomLat),
        longitude: Number(roomLng),
        allowedRadiusMeters: Number(roomRadius),
      });
      resetRoomForm();
    }, 'Classroom added with GPS geofence.');
  };

  const resetSubjectForm = () => {
    setEditingSubjectId(null);
    setSubName('');
    setSubCode('');
  };

  const handleSaveSubject = (e: FormEvent) => {
    e.preventDefault();
    const fId = subFacultyId || faculty[0]?.id || '';
    const cId = subClassId || classes[0]?.id || '';
    if (editingSubjectId) {
      void run(async () => {
        await updateSubject(editingSubjectId, {
          subjectName: subName,
          subjectCode: subCode,
          facultyId: fId,
          classId: cId,
        });
        resetSubjectForm();
      }, 'Subject updated and synced to all linked timetable slots in Faculty and Student portals.');
      return;
    }
    void run(async () => {
      await createSubject({
        subjectName: subName,
        subjectCode: subCode,
        facultyId: fId,
        classId: cId,
      });
      resetSubjectForm();
    }, 'Subject added and assigned to faculty & class.');
  };

  const resetTimetableForm = () => {
    setEditingTimetableId(null);
    setTtDay(1);
    setTtStart('09:00');
    setTtEnd('09:50');
  };

  const handleSaveTimetable = (e: FormEvent) => {
    e.preventDefault();
    const sId = ttSubjectId || subjects[0]?.id || '';
    const rId = ttRoomId || classrooms[0]?.id || '';
    const sub = subById.get(sId);
    if (!sub) {
      onNotify('err', 'Please create a subject first.');
      return;
    }
    if (editingTimetableId) {
      void run(async () => {
        await updateTimetableSlot(editingTimetableId, {
          subjectId: sId,
          classroomId: rId,
          facultyId: sub.facultyId,
          classId: sub.classId,
          dayOfWeek: Number(ttDay),
          startTime: ttStart,
          endTime: ttEnd,
        });
        resetTimetableForm();
      }, 'Timetable slot updated live in the Faculty and Student portals.');
      return;
    }
    void run(async () => {
      await createTimetableSlot({
        subjectId: sId,
        classroomId: rId,
        facultyId: sub.facultyId,
        classId: sub.classId,
        dayOfWeek: Number(ttDay),
        startTime: ttStart,
        endTime: ttEnd,
      });
      resetTimetableForm();
    }, 'Timetable slot added. It now appears live in the Faculty and Student portals.');
  };

  const sortedTimetable = [...timetable].sort((a, b) =>
    a.dayOfWeek !== b.dayOfWeek ? a.dayOfWeek - b.dayOfWeek : a.startTime.localeCompare(b.startTime),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'timetable', label: 'Timetable Slots' },
            { key: 'subjects', label: 'Subjects & Assignments' },
            { key: 'catalog', label: 'Departments, Classes & Rooms' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSubTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
              subTab === t.key
                ? 'bg-blue-600/20 border-blue-500/50 text-blue-300'
                : 'bg-[#111C33] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TIMETABLE */}
      {subTab === 'timetable' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveTimetable}
            className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                {editingTimetableId ? 'Edit Timetable Slot' : 'Add Timetable Slot'}
              </h3>
              {editingTimetableId && (
                <button
                  type="button"
                  onClick={resetTimetableForm}
                  className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancel edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <select
                value={ttSubjectId || subjects[0]?.id || ''}
                onChange={(e) => setTtSubjectId(e.target.value)}
                className="lg:col-span-2 min-h-[40px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                required
              >
                {subjects.length === 0 && <option value="">Add a subject first</option>}
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subjectName} ({s.subjectCode}) — {facById.get(s.facultyId)?.fullName || 'Faculty'}
                  </option>
                ))}
              </select>
              <select
                value={ttRoomId || classrooms[0]?.id || ''}
                onChange={(e) => setTtRoomId(e.target.value)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                required
              >
                {classrooms.length === 0 && <option value="">Add a room first</option>}
                {classrooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.roomName}
                  </option>
                ))}
              </select>
              <select
                value={ttDay}
                onChange={(e) => setTtDay(Number(e.target.value))}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
              >
                {DAY_FULL.map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={ttStart}
                  onChange={(e) => setTtStart(e.target.value)}
                  className="w-full min-h-[40px] px-2 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs font-mono text-white"
                  required
                />
                <input
                  type="time"
                  value={ttEnd}
                  onChange={(e) => setTtEnd(e.target.value)}
                  className="w-full min-h-[40px] px-2 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs font-mono text-white"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy || subjects.length === 0 || classrooms.length === 0}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                {editingTimetableId ? 'Save Slot' : 'Add Slot'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 overflow-x-auto">
            {sortedTimetable.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">No timetable slots configured yet.</p>
            ) : (
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-xs">
                    <th className="py-2.5 pr-4 font-medium">Day</th>
                    <th className="py-2.5 pr-4 font-medium">Time</th>
                    <th className="py-2.5 pr-4 font-medium">Subject</th>
                    <th className="py-2.5 pr-4 font-medium">Faculty</th>
                    <th className="py-2.5 pr-4 font-medium">Class</th>
                    <th className="py-2.5 pr-4 font-medium">Room</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {sortedTimetable.map((slot) => (
                    <tr key={slot.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-4 text-white font-medium whitespace-nowrap">
                        {DAY_SHORT[slot.dayOfWeek]}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-300 whitespace-nowrap">
                        {slot.startTime}–{slot.endTime}
                      </td>
                      <td className="py-2.5 pr-4 text-white">
                        {subById.get(slot.subjectId)?.subjectName || slot.subjectId}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-300">
                        {facById.get(slot.facultyId)?.fullName || 'Unassigned'}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-300 whitespace-nowrap">
                        {classLabel(slot.classId)}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-300 whitespace-nowrap">
                        {roomById.get(slot.classroomId)?.roomName || 'Room'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTimetableId(slot.id);
                              setTtSubjectId(slot.subjectId);
                              setTtRoomId(slot.classroomId);
                              setTtDay(slot.dayOfWeek);
                              setTtStart(slot.startTime);
                              setTtEnd(slot.endTime);
                            }}
                            className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
                            aria-label="Edit timetable slot"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void run(() => deleteTimetableSlot(slot.id), 'Timetable slot deleted.')}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                            aria-label="Delete timetable slot"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* SUBJECTS */}
      {subTab === 'subjects' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveSubject}
            className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                {editingSubjectId ? 'Edit Subject & Reassign Faculty/Class' : 'Add Subject & Assign Faculty'}
              </h3>
              {editingSubjectId && (
                <button
                  type="button"
                  onClick={resetSubjectForm}
                  className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancel edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                placeholder="Subject Name (e.g., Operating Systems)"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                required
              />
              <input
                type="text"
                placeholder="Code (e.g., CS502)"
                value={subCode}
                onChange={(e) => setSubCode(e.target.value.toUpperCase())}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs font-mono uppercase text-white"
                required
              />
              <select
                value={subFacultyId || faculty[0]?.id || ''}
                onChange={(e) => setSubFacultyId(e.target.value)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                required
              >
                {faculty.length === 0 && <option value="">Add faculty first</option>}
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.facultyCode || f.id})
                  </option>
                ))}
              </select>
              <select
                value={subClassId || classes[0]?.id || ''}
                onChange={(e) => setSubClassId(e.target.value)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                required
              >
                {classes.length === 0 && <option value="">Add class first</option>}
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {classLabel(c.id)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy || faculty.length === 0 || classes.length === 0}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                {editingSubjectId ? 'Save Subject' : 'Add Subject'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 overflow-x-auto">
            {subjects.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">No subjects created yet.</p>
            ) : (
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-xs">
                    <th className="py-2.5 pr-4 font-medium">Code</th>
                    <th className="py-2.5 pr-4 font-medium">Subject</th>
                    <th className="py-2.5 pr-4 font-medium">Assigned Faculty</th>
                    <th className="py-2.5 pr-4 font-medium">Class</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-4 font-mono text-white">{sub.subjectCode}</td>
                      <td className="py-2.5 pr-4 text-slate-200">{sub.subjectName}</td>
                      <td className="py-2.5 pr-4 text-slate-300">
                        {facById.get(sub.facultyId)?.fullName || 'Unassigned'}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-300">{classLabel(sub.classId)}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubjectId(sub.id);
                              setSubName(sub.subjectName);
                              setSubCode(sub.subjectCode);
                              setSubFacultyId(sub.facultyId);
                              setSubClassId(sub.classId);
                            }}
                            className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
                            aria-label="Edit subject"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void run(
                                () => deleteSubject(sub.id),
                                'Subject and its linked timetable slots deleted.',
                              )
                            }
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                            aria-label="Delete subject"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* CATALOG: DEPARTMENTS, CLASSES & CLASSROOMS */}
      {subTab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Departments */}
          <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">Departments</h3>
            <form onSubmit={handleAddDepartment} className="space-y-2.5">
              <input
                type="text"
                placeholder="Department Name"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                required
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Code (CSE)"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs font-mono uppercase text-white"
                  required
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
            </form>
            <div className="divide-y divide-slate-800 text-xs">
              {departments.map((d) => (
                <div key={d.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-200">
                    <strong className="font-mono text-white">{d.departmentCode}</strong> · {d.departmentName}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => deleteDepartment(d.id), 'Department removed.')}
                    className="text-rose-400 hover:text-rose-300"
                    aria-label="Delete department"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Classes */}
          <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">Classes &amp; Sections</h3>
            <form onSubmit={handleAddClass} className="space-y-2.5">
              <select
                value={clsDeptId || departments[0]?.id || ''}
                onChange={(e) => setClsDeptId(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                required
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.departmentCode}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  max={6}
                  placeholder="Year"
                  value={clsYear}
                  onChange={(e) => setClsYear(Number(e.target.value))}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs font-mono text-white"
                  required
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  placeholder="Sem"
                  value={clsSem}
                  onChange={(e) => setClsSem(Number(e.target.value))}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs font-mono text-white"
                  required
                />
                <input
                  type="text"
                  placeholder="Sec"
                  value={clsSec}
                  onChange={(e) => setClsSec(e.target.value.toUpperCase())}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs font-mono uppercase text-white"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy || departments.length === 0}
                className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Add Class Section
              </button>
            </form>
            <div className="divide-y divide-slate-800 text-xs">
              {classes.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-200 font-mono">{classLabel(c.id)}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => deleteClassSection(c.id), 'Class section removed.')}
                    className="text-rose-400 hover:text-rose-300"
                    aria-label="Delete class"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Classrooms */}
          <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {editingRoomId ? 'Edit Classroom GPS' : 'Classrooms (GPS Geofence)'}
              </h3>
              {editingRoomId && (
                <button
                  type="button"
                  onClick={resetRoomForm}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>
            <form onSubmit={handleSaveRoom} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Room (F101)"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                  required
                />
                <input
                  type="text"
                  placeholder="Floor"
                  value={roomFloor}
                  onChange={(e) => setRoomFloor(e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-xs text-white"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Lat"
                  value={roomLat}
                  onChange={(e) => setRoomLat(e.target.value)}
                  className="min-h-[38px] px-2 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-[11px] font-mono text-white"
                  required
                />
                <input
                  type="text"
                  placeholder="Lng"
                  value={roomLng}
                  onChange={(e) => setRoomLng(e.target.value)}
                  className="min-h-[38px] px-2 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-[11px] font-mono text-white"
                  required
                />
                <input
                  type="number"
                  min={5}
                  max={2000}
                  placeholder="Radius(m)"
                  value={roomRadius}
                  onChange={(e) => setRoomRadius(e.target.value)}
                  className="min-h-[38px] px-2 py-1.5 rounded-xl bg-[#0B1325] border border-slate-700 text-[11px] font-mono text-white"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                {editingRoomId ? 'Save Classroom' : 'Add Classroom'}
              </button>
            </form>
            <div className="divide-y divide-slate-800 text-xs">
              {classrooms.map((r) => (
                <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-200">
                    <strong className="text-white">{r.roomName}</strong> · {r.floor}{' '}
                    <span className="font-mono text-slate-400">({r.allowedRadiusMeters}m)</span>
                  </span>
                  <div className="inline-flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRoomId(r.id);
                        setRoomName(r.roomName);
                        setRoomFloor(r.floor);
                        setRoomLat(String(r.latitude));
                        setRoomLng(String(r.longitude));
                        setRoomRadius(String(r.allowedRadiusMeters));
                      }}
                      className="text-slate-300 hover:text-white"
                      aria-label="Edit classroom"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void run(() => deleteClassroom(r.id), 'Classroom removed.')}
                      className="text-rose-400 hover:text-rose-300"
                      aria-label="Delete classroom"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
