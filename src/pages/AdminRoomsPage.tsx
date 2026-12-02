import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Plus, Power, X } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { MeetingRoom } from '../types/meetcom.ts';

export function AdminRoomsPage() {
  const [rooms, setRooms] = useState<MeetingRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MeetingRoom | null>(null);

  const [roomName, setRoomName] = useState('');
  const [location, setLocation] = useState('');
  const [capacity, setCapacity] = useState(10);
  const [facilities, setFacilities] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/rooms', { params: { includeInactive: 'true' } });
      setRooms(data.rooms || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load rooms.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const openCreateModal = () => {
    setEditing(null);
    setRoomName('');
    setLocation('');
    setCapacity(10);
    setFacilities('4K Display, Video Conferencing, Whiteboard, High-Speed Wi-Fi');
    setDescription('');
    setImageUrl('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (room: MeetingRoom) => {
    setEditing(room);
    setRoomName(room.roomName);
    setLocation(room.location);
    setCapacity(room.capacity);
    setFacilities((room.facilities || []).join(', '));
    setDescription(room.description || '');
    setImageUrl(room.imageUrl || '');
    setIsActive(room.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        roomName,
        location,
        capacity: Number(capacity),
        facilities: facilities.split(',').map((f) => f.trim()).filter(Boolean),
        description,
        imageUrl: imageUrl || null,
        isActive,
      };
      if (editing) {
        await api.put(`/rooms/${editing.id}`, payload);
        setSuccessMsg(`${roomName} updated successfully.`);
      } else {
        await api.post('/rooms', payload);
        setSuccessMsg(`${roomName} created successfully.`);
      }
      setModalOpen(false);
      await loadRooms();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save meeting room.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (room: MeetingRoom) => {
    setError(null);
    try {
      await api.put(`/rooms/${room.id}`, { isActive: !room.isActive });
      setSuccessMsg(`${room.roomName} ${room.isActive ? 'deactivated' : 'activated'}.`);
      await loadRooms();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to change room status.'));
    }
  };

  return (
    <DashboardLayout>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Manage Meeting Rooms</h1>
          <p className="page-subheading">
            Configure room inventory, seating capacities, facilities, and active booking availability.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={16} />
          Add Room
        </button>
      </div>

      {successMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Room Name</th>
                <th>Location</th>
                <th>Capacity</th>
                <th>Facilities</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center' }}>Loading rooms...</td>
                </tr>
              ) : (
                rooms.map((room) => (
                  <tr key={room.id}>
                    <td style={{ fontWeight: 600 }}>{room.roomName}</td>
                    <td>{room.location}</td>
                    <td className="tabular-nums">{room.capacity} seats</td>
                    <td style={{ color: 'var(--color-text-secondary)' }}>
                      {(room.facilities || []).join(' · ')}
                    </td>
                    <td><StatusBadge status={room.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditModal(room)}>
                          <Edit3 size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${room.isActive ? 'btn-danger' : 'btn-navy'}`}
                          onClick={() => toggleActive(room)}
                        >
                          <Power size={14} />
                          {room.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 className="card-title" style={{ fontSize: '18px' }}>
                {editing ? `Edit ${editing.roomName}` : 'Add Meeting Room'}
              </h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="rm-name">Room Name *</label>
                  <input id="rm-name" className="form-input" value={roomName} onChange={(e) => setRoomName(e.target.value)} required />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="rm-loc">Location *</label>
                  <input id="rm-loc" className="form-input" value={location} onChange={(e) => setLocation(e.target.value)} required />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="rm-cap">Capacity *</label>
                  <input id="rm-cap" type="number" min={1} className="form-input" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} required />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="rm-img">Image Path / URL</label>
                  <input id="rm-img" className="form-input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="/src/assets/images/..." />
                </div>
                <div className="form-field full">
                  <label className="form-label" htmlFor="rm-fac">Facilities (comma-separated)</label>
                  <input id="rm-fac" className="form-input" value={facilities} onChange={(e) => setFacilities(e.target.value)} />
                </div>
                <div className="form-field full">
                  <label className="form-label" htmlFor="rm-desc">Description</label>
                  <textarea id="rm-desc" className="form-textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
