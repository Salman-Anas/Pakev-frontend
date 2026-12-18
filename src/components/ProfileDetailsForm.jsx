import React, { useEffect, useRef, useState } from 'react';
import { useCart } from '../context/CartContext';
import { updateMe, uploadAvatar, removeAvatar, apiErrorMessage } from '../services/account';

const CITIES = [
  'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar',
  'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Bahawalpur', 'Sargodha', 'Sukkur',
  'Dera Ghazi Khan', 'Abbottabad', 'Mardan', 'Sahiwal',
];

// Exactly 11 digits, starting with 03 (same rule as the backend and the database).
const PHONE_PATTERN = /^03\d{9}$/;

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const fieldsFrom = (user) => ({
  name: user?.name || '',
  phone: user?.phone || '',
  city: user?.city || '',
  address: user?.address || '',
});

const inputClass = 'w-full p-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-orange-500 transition';

// Name, phone, address, city (required to order) and an optional profile picture.
export default function ProfileDetailsForm() {
  const { user, updateUser } = useCart();
  const [form, setForm] = useState(() => fieldsFrom(user));
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'error' | 'success', text }
  const fileInputRef = useRef(null);

  // The profile is refreshed from the server after load; pick that up unless
  // the customer has already started typing.
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) setForm(fieldsFrom(user));
  }, [user, dirty]);

  const handleChange = (e) => {
    const { name } = e.target;
    // Phone: digits only, never more than 11.
    const value = name === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 11) : e.target.value;
    setDirty(true);
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);

    if (!PHONE_PATTERN.test(form.phone)) {
      setMessage({ type: 'error', text: 'Phone number must be exactly 11 digits and start with 03, e.g. 03001234567' });
      return;
    }

    setSaving(true);
    try {
      const profile = await updateMe(user.token, {
        name: form.name.trim(),
        phone: form.phone,
        city: form.city.trim(),
        address: form.address.trim(),
      });
      updateUser(profile);
      setDirty(false);
      setMessage({ type: 'success', text: 'Details saved. You can now place orders.' });
    } catch (error) {
      setMessage({ type: 'error', text: apiErrorMessage(error, 'Could not save your details') });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMessage(null);

    if (!AVATAR_TYPES.includes(file.type)) {
      setMessage({ type: 'error', text: 'Profile picture must be a JPG, PNG or WebP image.' });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setMessage({ type: 'error', text: 'Profile picture must be smaller than 2 MB.' });
      return;
    }

    setAvatarBusy(true);
    try {
      updateUser(await uploadAvatar(user.token, file));
    } catch (error) {
      setMessage({ type: 'error', text: apiErrorMessage(error, 'Could not upload the picture') });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleAvatarRemove = async () => {
    setMessage(null);
    setAvatarBusy(true);
    try {
      updateUser(await removeAvatar(user.token));
    } catch (error) {
      setMessage({ type: 'error', text: apiErrorMessage(error, 'Could not remove the picture') });
    } finally {
      setAvatarBusy(false);
    }
  };

  if (!user) return null;

  return (
    <div className="max-w-2xl">
      {!user.profileComplete && (
        <div className="mb-6 flex items-start gap-3 bg-red-50 border border-red-100 text-red-800 p-4 rounded-2xl">
          <span className="flex-none h-6 w-6 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center">1</span>
          <div>
            <p className="font-bold">Complete your details</p>
            <p className="text-sm text-red-700">Add your phone number, address and city. Orders can't be placed until these are filled in.</p>
          </div>
        </div>
      )}

      {/* Profile picture (optional) */}
      <div className="flex items-center gap-5 mb-8">
        <div className="w-20 h-20 rounded-full overflow-hidden bg-orange-100 text-orange-600 flex items-center justify-center text-3xl font-bold border-4 border-white shadow-lg flex-none">
          {user.avatarUrl
            ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
            : (user.name || '?').charAt(0).toUpperCase()}
        </div>
        <div>
          <p className="font-semibold text-gray-900">Profile picture <span className="text-gray-400 font-normal">(optional)</span></p>
          <div className="flex flex-wrap gap-2 mt-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarBusy}
              className="px-4 py-2 bg-black text-white text-sm font-bold rounded-lg hover:bg-orange-600 transition disabled:opacity-50"
            >
              {avatarBusy ? 'Please wait...' : user.avatarUrl ? 'Change' : 'Upload'}
            </button>
            {user.avatarUrl && (
              <button
                type="button"
                onClick={handleAvatarRemove}
                disabled={avatarBusy}
                className="px-4 py-2 border border-gray-300 text-sm font-bold rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
              >
                Remove
              </button>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-1">JPG, PNG or WebP, up to 2 MB</p>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarSelect} />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="pd-name" className="block text-sm font-semibold text-gray-700 mb-1">Full name</label>
            <input id="pd-name" name="name" value={form.name} onChange={handleChange} maxLength={80} className={inputClass} required />
          </div>
          <div>
            <label htmlFor="pd-email" className="block text-sm font-semibold text-gray-700 mb-1">Email</label>
            <input id="pd-email" value={user.email || ''} className={`${inputClass} bg-gray-50 text-gray-500`} disabled />
          </div>
          <div>
            <label htmlFor="pd-phone" className="block text-sm font-semibold text-gray-700 mb-1">Phone number <span className="text-red-500">*</span></label>
            <input
              id="pd-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder="03001234567"
              pattern="03[0-9]{9}"
              title="11 digits starting with 03"
              aria-describedby="pd-phone-hint"
              className={inputClass}
              required
            />
            <p id="pd-phone-hint" className={`text-xs mt-1 ${form.phone && !PHONE_PATTERN.test(form.phone) ? 'text-red-500' : 'text-gray-400'}`}>
              11 digits starting with 03 ({form.phone.length}/11)
            </p>
          </div>
          <div>
            <label htmlFor="pd-city" className="block text-sm font-semibold text-gray-700 mb-1">City <span className="text-red-500">*</span></label>
            <input
              id="pd-city"
              name="city"
              list="pd-city-options"
              autoComplete="address-level2"
              value={form.city}
              onChange={handleChange}
              maxLength={60}
              className={inputClass}
              required
            />
            <datalist id="pd-city-options">
              {CITIES.map((city) => <option key={city} value={city} />)}
            </datalist>
          </div>
        </div>

        <div>
          <label htmlFor="pd-address" className="block text-sm font-semibold text-gray-700 mb-1">Address <span className="text-red-500">*</span></label>
          <textarea
            id="pd-address"
            name="address"
            rows="3"
            autoComplete="street-address"
            value={form.address}
            onChange={handleChange}
            placeholder="House no, street, area"
            minLength={5}
            maxLength={300}
            className={inputClass}
            required
          />
        </div>

        {message && (
          <div className={`p-3 rounded-lg text-sm ${message.type === 'error' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>
            {message.text}
          </div>
        )}

        <button type="submit" disabled={saving} className="px-8 py-3 bg-black text-white font-bold rounded-xl hover:bg-orange-600 transition shadow-lg disabled:opacity-50">
          {saving ? 'Saving...' : 'Save details'}
        </button>
      </form>
    </div>
  );
}
