import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Program, ProgramStatus, ProgramType } from '../../types';
import { dbStore } from '../../services/dbStore';
import { useApp } from '../../context/AppContext';
import { Button, Field, Input, Select, Textarea, cx, inputClass } from '../ui';
import { todayISO } from '../../utils/formatters';

interface ProgramModalProps {
  isOpen: boolean;
  onClose: () => void;
  programToEdit?: Program | null;
}

const TYPES: ProgramType[] = ['International Clinic', 'India Camp', 'Tournament', 'Training Program', 'Other Event'];
const STATUSES: ProgramStatus[] = ['Draft', 'Active', 'Completed', 'Cancelled'];

const blank = () => ({
  name: '',
  type: 'International Clinic' as ProgramType,
  location: '',
  startDate: todayISO(),
  endDate: '',
  description: '',
  maxParticipants: 25,
  totalFee: 100000,
  currency: 'INR',
  status: 'Active' as ProgramStatus,
  coordinatorName: '',
  coordinatorPhone: '',
});

export const ProgramModal: React.FC<ProgramModalProps> = ({ isOpen, onClose, programToEdit }) => {
  const { addToast, refreshData } = useApp();
  const [form, setForm] = useState(blank());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (programToEdit) {
      setForm({
        name: programToEdit.name,
        type: programToEdit.type,
        location: programToEdit.location,
        startDate: programToEdit.startDate,
        endDate: programToEdit.endDate,
        description: programToEdit.description,
        maxParticipants: programToEdit.maxParticipants,
        totalFee: programToEdit.totalFee,
        currency: programToEdit.currency,
        status: programToEdit.status,
        coordinatorName: programToEdit.coordinatorName || '',
        coordinatorPhone: programToEdit.coordinatorPhone || '',
      });
    } else {
      setForm(blank());
    }
  }, [programToEdit, isOpen]);

  const set = <K extends keyof ReturnType<typeof blank>>(key: K, value: ReturnType<typeof blank>[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.location.trim()) return setError('Program name and location are required.');
    if (form.totalFee <= 0) return setError('Fee must be more than zero.');
    if (form.endDate && form.startDate && form.endDate < form.startDate) return setError('End date is before the start date.');
    try {
      if (programToEdit) {
        dbStore.updateProgram(programToEdit.id, form);
        addToast('success', 'Program updated', form.name);
      } else {
        dbStore.createProgram(form);
        addToast('success', 'Program created', form.name);
      }
      refreshData();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not save the program.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={programToEdit ? 'Edit program' : 'New program'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="program-form">
            {programToEdit ? 'Save changes' : 'Create program'}
          </Button>
        </>
      }
    >
      <form id="program-form" onSubmit={handleSubmit} className="space-y-5">
        <Field label="Program name" required>
          <Input autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Real Madrid Youth Football Clinic 2027" />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Type">
            <Select value={form.type} onChange={(e) => set('type', e.target.value as ProgramType)}>
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set('status', e.target.value as ProgramStatus)}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Location" required>
          <Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Madrid, Spain" />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Starts">
            <Input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
          </Field>
          <Field label="Ends">
            <Input type="date" value={form.endDate} min={form.startDate} onChange={(e) => set('endDate', e.target.value)} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Fee per student">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">₹</span>
              <input
                type="number"
                min={1}
                value={form.totalFee || ''}
                onChange={(e) => set('totalFee', Number(e.target.value))}
                className={cx(inputClass, 'num pl-7')}
              />
            </div>
          </Field>
          <Field label="Seats">
            <Input type="number" min={1} value={form.maxParticipants || ''} onChange={(e) => set('maxParticipants', Number(e.target.value))} className="num" />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Coordinator">
            <Input value={form.coordinatorName} onChange={(e) => set('coordinatorName', e.target.value)} placeholder="Name" />
          </Field>
          <Field label="Coordinator phone">
            <Input type="tel" value={form.coordinatorPhone} onChange={(e) => set('coordinatorPhone', e.target.value)} placeholder="+91" />
          </Field>
        </div>

        <Field label="Description">
          <Textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={3} placeholder="What's included: coaching, travel, kit…" />
        </Field>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>}
      </form>
    </Modal>
  );
};
