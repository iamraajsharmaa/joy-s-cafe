import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Pencil, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { GalleryImageEntry } from '../../types';

interface AdminGallerySectionProps {
  token: string;
  refreshKey?: number;
  onRefresh: () => void;
}

const GALLERY_CATEGORY_OPTIONS = [
  'Cafe Interior',
  'Restaurant Seating',
  'Snacks',
  'Combo Meals',
  'Rice Dishes',
  'Beverages',
];

export function AdminGallerySection({
  token,
  refreshKey = 0,
  onRefresh,
}: AdminGallerySectionProps) {
  const [images, setImages] = useState<GalleryImageEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add / Edit modal form
  const [editing, setEditing] = useState<GalleryImageEntry | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Cafe Interior');
  const [imageUrl, setImageUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadImages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ images: GalleryImageEntry[] }>('/api/admin/gallery', { token });
      setImages(res.images);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load gallery photos.',
      });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadImages();
  }, [loadImages, refreshKey]);

  const openAdd = () => {
    setIsNew(true);
    setEditing(null);
    setTitle('');
    setCategory('Cafe Interior');
    setImageUrl('');
    setCaption('');
    setSortOrder(String(images.length + 1));
    setIsActive(true);
  };

  const openEdit = (img: GalleryImageEntry) => {
    setIsNew(false);
    setEditing(img);
    setTitle(img.title);
    setCategory(img.category);
    setImageUrl(img.imageUrl);
    setCaption(img.caption || '');
    setSortOrder(String(img.sortOrder));
    setIsActive(img.isActive);
  };

  const closeModal = () => {
    setIsNew(false);
    setEditing(null);
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>, replaceTarget?: GalleryImageEntry) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest<{ imageUrl: string }>('/api/admin/upload', {
          method: 'POST',
          token,
          body: { filename: file.name, dataUrl: reader.result },
        });
        if (replaceTarget) {
          await apiRequest(`/api/admin/gallery/${replaceTarget.id}`, {
            method: 'PATCH',
            token,
            body: { imageUrl: res.imageUrl },
          });
          setNotice({ type: 'ok', text: `Replaced photo for "${replaceTarget.title}".` });
          await loadImages();
          onRefresh();
        } else {
          setImageUrl(res.imageUrl);
          setNotice({ type: 'ok', text: 'Photo uploaded cleanly. Save form to publish.' });
        }
      } catch (err) {
        setNotice({
          type: 'err',
          text: err instanceof Error ? err.message : 'Image upload failed.',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        title,
        category,
        imageUrl,
        caption,
        sortOrder: Number(sortOrder) || 1,
        isActive,
      };
      if (isNew) {
        await apiRequest('/api/admin/gallery', {
          method: 'POST',
          token,
          body: payload,
        });
        setNotice({ type: 'ok', text: 'Added new photograph to gallery.' });
      } else if (editing) {
        await apiRequest(`/api/admin/gallery/${editing.id}`, {
          method: 'PATCH',
          token,
          body: payload,
        });
        setNotice({ type: 'ok', text: 'Updated gallery photograph.' });
      }
      closeModal();
      await loadImages();
      onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save gallery photograph.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (img: GalleryImageEntry) => {
    try {
      await apiRequest(`/api/admin/gallery/${img.id}`, {
        method: 'DELETE',
        token,
      });
      setNotice({ type: 'ok', text: `Deleted "${img.title}".` });
      await loadImages();
      onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to delete photograph.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#292323]">
            Cafe Gallery Management
          </h2>
          <p className="text-xs text-[#292323]/65">
            Upload, replace, organize, or hide photographs displayed on the Homepage and Gallery page.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#711B2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#4B101C] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Gallery Photo
        </button>
      </div>

      {notice && (
        <div
          className={`rounded-lg px-4 py-3 text-sm border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {notice.text}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center text-sm text-[#292323]/65">
          Loading gallery photographs...
        </div>
      ) : images.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center space-y-2">
          <ImagePlus className="w-8 h-8 text-[#711B2B]/40 mx-auto" />
          <p className="text-sm text-[#292323]/70">No gallery photographs added yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {images.map((img) => (
            <div
              key={img.id}
              className={`bg-white rounded-xl border border-[#711B2B]/12 overflow-hidden flex flex-col justify-between ${
                !img.isActive ? 'opacity-60' : ''
              }`}
            >
              <div>
                <div className="aspect-[4/3] bg-[#F7EBDC] relative">
                  <img
                    src={img.imageUrl}
                    alt={img.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {!img.isActive && (
                    <span className="absolute top-2 left-2 bg-black/75 text-white text-[10px] font-semibold px-2 py-0.5 rounded">
                      Hidden
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between text-[11px] text-[#711B2B] font-semibold">
                    <span>{img.category}</span>
                    <span className="font-mono-num text-[#292323]/55">#{img.sortOrder}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#292323] mt-0.5">
                    {img.title}
                  </h3>
                  {img.caption && (
                    <p className="text-xs text-[#292323]/70 mt-1 line-clamp-2">{img.caption}</p>
                  )}
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#292323]/10 flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#711B2B]/20 bg-[#FFF5E9] text-[#711B2B] font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Replace
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFileUpload(e, img)}
                    className="hidden"
                  />
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(img)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#292323]/20 font-semibold text-[#292323] hover:bg-[#FFF5E9] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(img)}
                    aria-label={`Delete ${img.title}`}
                    className="p-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {(isNew || editing) && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 border border-[#711B2B]/15"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#711B2B]">
                {isNew ? 'Add Gallery Photograph' : 'Edit Gallery Photograph'}
              </h3>
              <button type="button" onClick={closeModal} className="cursor-pointer">
                <X className="w-5 h-5 text-[#292323]/60" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Photo Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Warm Cafe Dining Area"
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm bg-white"
                >
                  {GALLERY_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Sort Order</label>
                <input
                  type="number"
                  min={1}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Image URL or Upload *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="/src/assets/images/... or upload"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#711B2B]/20 text-xs"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#FFF5E9] border border-[#711B2B]/20 text-xs font-semibold text-[#711B2B] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFileUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Caption</label>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Short description shown on gallery card..."
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Visible on Customer Gallery</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 rounded-lg border border-[#292323]/20 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Photo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
