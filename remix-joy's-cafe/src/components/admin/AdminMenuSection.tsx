import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  ImageOff,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { FoodCategory, FoodItem } from '../../types';

interface AdminMenuSectionProps {
  token: string;
  mode: 'items' | 'categories';
  categories: FoodCategory[];
  items: FoodItem[];
  onRefresh: () => void;
}

/**
 * Resize and compress uploaded dish photos on the client so mobile/desktop cards
 * load quickly while staying crisp and under the 2.5 MB server upload limit.
 */
async function optimizeImageFileToDataUrl(file: File): Promise<string> {
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP photograph.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        const maxWidth = 1200;
        const maxHeight = 900;
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const optimized = canvas.toDataURL(outputMime, 0.86);
        resolve(optimized.length < rawDataUrl.length ? optimized : rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function extractUploadedMediaFilename(url?: string): string | null {
  if (!url) return null;
  const match = /^\/api\/media\/((?:item-\d+-)?[a-f0-9-]+\.(?:jpg|png|webp))$/.exec(url.trim());
  return match ? match[1] : null;
}

export function AdminMenuSection({
  token,
  mode,
  categories,
  items,
  onRefresh,
}: AdminMenuSectionProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');
  const [photoFilter, setPhotoFilter] = useState<'all' | 'missing' | 'verified' | 'duplicate'>('all');
  const [activeView, setActiveView] = useState<'table' | 'checklist'>('table');
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [creatingItem, setCreatingItem] = useState(false);
  const [previewItem, setPreviewItem] = useState<FoodItem | null>(null);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [syncingPhotos, setSyncingPhotos] = useState(false);

  // Item form state
  const [formCategoryId, setFormCategoryId] = useState<number>(categories[0]?.id || 1);
  const [formName, setFormName] = useState('');
  const [formPrice, setFormPrice] = useState('140');
  const [formDesc, setFormDesc] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formVegType, setFormVegType] = useState<'veg' | 'egg' | 'non_veg'>('veg');
  const [formAvailable, setFormAvailable] = useState(true);
  const [formPopular, setFormPopular] = useState(false);
  const [formBestSeller, setFormBestSeller] = useState(false);
  const [formOptions, setFormOptions] = useState<
    Array<{ optionGroup: string; label: string; price: number }>
  >([]);
  const [formUploading, setFormUploading] = useState(false);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catTiming, setCatTiming] = useState('');
  const [catFooter, setCatFooter] = useState('');
  const [editingCat, setEditingCat] = useState<FoodCategory | null>(null);

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Photo verification audit across all menu items
  const photoAudit = useMemo(() => {
    const urlCounts = new Map<string, number>();
    for (const item of items) {
      const normalized = (item.imageUrl || '').trim();
      if (normalized) {
        urlCounts.set(normalized, (urlCounts.get(normalized) || 0) + 1);
      }
    }

    const duplicateUrls = new Set<string>();
    urlCounts.forEach((count, url) => {
      if (count > 1) duplicateUrls.add(url);
    });

    const verifiedCount = items.filter((item) => {
      const url = (item.imageUrl || '').trim();
      return Boolean(url) && !duplicateUrls.has(url);
    }).length;

    const missingCount = items.filter((item) => !(item.imageUrl || '').trim()).length;
    const duplicateCount = items.filter((item) => duplicateUrls.has((item.imageUrl || '').trim())).length;

    const byCategory = categories.map((cat) => {
      const catItems = items.filter((it) => it.categoryId === cat.id);
      const catVerified = catItems.filter((it) => {
        const u = (it.imageUrl || '').trim();
        return Boolean(u) && !duplicateUrls.has(u);
      }).length;
      return {
        category: cat,
        total: catItems.length,
        verified: catVerified,
        missing: catItems.filter((it) => !(it.imageUrl || '').trim()).length,
        items: catItems,
      };
    });

    return {
      total: items.length,
      verifiedCount,
      missingCount,
      duplicateCount,
      duplicateUrls,
      byCategory,
      coveragePercent: items.length > 0 ? Math.round((verifiedCount / items.length) * 100) : 0,
    };
  }, [categories, items]);

  const cleanupMediaFileIfUploaded = async (url?: string) => {
    const filename = extractUploadedMediaFilename(url);
    if (!filename) return;
    try {
      await apiRequest(`/api/admin/upload/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
        token,
      });
    } catch {
      // Best-effort cleanup
    }
  };

  const openNewItem = () => {
    setEditingItem(null);
    setCreatingItem(true);
    setFormCategoryId(categories[0]?.id || 1);
    setFormName('');
    setFormPrice('120');
    setFormDesc('');
    setFormImageUrl('');
    setFormVegType('veg');
    setFormAvailable(true);
    setFormPopular(false);
    setFormBestSeller(false);
    setFormOptions([]);
    setErrorMsg('');
  };

  const openEditItem = (item: FoodItem) => {
    setCreatingItem(false);
    setEditingItem(item);
    setFormCategoryId(item.categoryId);
    setFormName(item.name);
    setFormPrice(String(item.price));
    setFormDesc(item.description);
    setFormImageUrl(item.imageUrl || '');
    setFormVegType(item.vegType);
    setFormAvailable(item.isAvailable);
    setFormPopular(item.isPopular);
    setFormBestSeller(item.isBestSeller);
    setFormOptions(
      item.options.map((o) => ({
        optionGroup: o.optionGroup,
        label: o.label,
        price: o.price,
      })),
    );
    setErrorMsg('');
  };

  const handleFormImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormUploading(true);
    setErrorMsg('');
    setMsg('');
    try {
      const dataUrl = await optimizeImageFileToDataUrl(file);
      const res = await apiRequest<{ imageUrl: string }>('/api/admin/upload', {
        method: 'POST',
        token,
        body: {
          filename: file.name,
          dataUrl,
          foodItemId: editingItem?.id,
        },
      });
      setFormImageUrl(res.imageUrl);
      setMsg('Dish photograph uploaded. Save item to publish.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setFormUploading(false);
    }
  };

  const handleDirectRowPhotoUpload = async (
    item: FoodItem,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyItemId(item.id);
    setErrorMsg('');
    setMsg('');
    try {
      const previousUrl = item.imageUrl;
      const dataUrl = await optimizeImageFileToDataUrl(file);
      const uploaded = await apiRequest<{ imageUrl: string }>('/api/admin/upload', {
        method: 'POST',
        token,
        body: {
          filename: file.name,
          dataUrl,
          foodItemId: item.id,
        },
      });
      await apiRequest(`/api/admin/items/${item.id}`, {
        method: 'PATCH',
        token,
        body: { imageUrl: uploaded.imageUrl },
      });
      if (previousUrl && previousUrl !== uploaded.imageUrl) {
        await cleanupMediaFileIfUploaded(previousUrl);
      }
      setMsg(
        previousUrl
          ? `Replaced photograph for "${item.name}".`
          : `Uploaded photograph for "${item.name}".`,
      );
      if (previewItem?.id === item.id) {
        setPreviewItem({ ...item, imageUrl: uploaded.imageUrl });
      }
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Unable to upload photo for ${item.name}.`);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDirectRowPhotoDelete = async (item: FoodItem) => {
    if (!item.imageUrl) return;
    setBusyItemId(item.id);
    setErrorMsg('');
    setMsg('');
    try {
      const previousUrl = item.imageUrl;
      await apiRequest(`/api/admin/items/${item.id}`, {
        method: 'PATCH',
        token,
        body: { imageUrl: '' },
      });
      await cleanupMediaFileIfUploaded(previousUrl);
      setMsg(`Removed photograph for "${item.name}" and flagged it for upload.`);
      if (previewItem?.id === item.id) {
        setPreviewItem(null);
      }
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Unable to remove photo for ${item.name}.`);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSyncVerifiedPhotos = async () => {
    setSyncingPhotos(true);
    setErrorMsg('');
    setMsg('');
    try {
      const res = await apiRequest<{ updatedCount: number }>(
        '/api/admin/items/sync-verified-photos',
        {
          method: 'POST',
          token,
        },
      );
      setMsg(
        res.updatedCount > 0
          ? `Applied ${res.updatedCount} built-in verified dish photograph${res.updatedCount === 1 ? '' : 's'} to matching menu items.`
          : 'All built-in verified dish photographs are already applied.',
      );
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sync verified photos.');
    } finally {
      setSyncingPhotos(false);
    }
  };

  const handleSaveItem = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErrorMsg('');
    try {
      const previousUrl = editingItem?.imageUrl || '';
      const payload = {
        categoryId: formCategoryId,
        name: formName,
        price: Number(formPrice),
        description: formDesc,
        imageUrl: formImageUrl.trim(),
        vegType: formVegType,
        isAvailable: formAvailable,
        isPopular: formPopular,
        isBestSeller: formBestSeller,
        options: formOptions,
      };
      if (editingItem) {
        await apiRequest(`/api/admin/items/${editingItem.id}`, {
          method: 'PATCH',
          token,
          body: payload,
        });
        if (previousUrl && previousUrl !== payload.imageUrl) {
          await cleanupMediaFileIfUploaded(previousUrl);
        }
        setMsg(`Updated "${formName}".`);
      } else {
        await apiRequest('/api/admin/items', {
          method: 'POST',
          token,
          body: payload,
        });
        setMsg(`Created "${formName}".`);
      }
      setEditingItem(null);
      setCreatingItem(false);
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save dish.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (
    item: FoodItem,
    field: 'isAvailable' | 'isPopular' | 'isBestSeller',
  ) => {
    await apiRequest(`/api/admin/items/${item.id}`, {
      method: 'PATCH',
      token,
      body: { [field]: !item[field] },
    });
    onRefresh();
  };

  const handleDeleteItem = async (item: FoodItem) => {
    await apiRequest(`/api/admin/items/${item.id}`, {
      method: 'DELETE',
      token,
    });
    if (item.imageUrl) {
      await cleanupMediaFileIfUploaded(item.imageUrl);
    }
    onRefresh();
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingCat) {
        await apiRequest(`/api/admin/categories/${editingCat.id}`, {
          method: 'PATCH',
          token,
          body: {
            name: catName,
            description: catDesc,
            timingNotice: catTiming,
            footerNotice: catFooter,
          },
        });
      } else {
        await apiRequest('/api/admin/categories', {
          method: 'POST',
          token,
          body: {
            name: catName,
            description: catDesc,
            timingNotice: catTiming,
            footerNotice: catFooter,
          },
        });
      }
      setEditingCat(null);
      setCatName('');
      setCatDesc('');
      setCatTiming('');
      setCatFooter('');
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= categories.length) return;
    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    await apiRequest('/api/admin/categories/reorder', {
      method: 'POST',
      token,
      body: { orderedIds: reordered.map((c) => c.id) },
    });
    onRefresh();
  };

  if (mode === 'categories') {
    return (
      <div className="space-y-6">
        <h2 className="font-display text-2xl font-bold text-[#292323]">
          Menu Categories
        </h2>

        <form
          onSubmit={handleSaveCategory}
          className="bg-white rounded-xl border border-[#711B2B]/12 p-5 grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Category Name"
            className="px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
          />
          <input
            type="text"
            value={catTiming}
            onChange={(e) => setCatTiming(e.target.value)}
            placeholder="Timing notice (optional)"
            className="px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
          />
          <input
            type="text"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Description"
            className="px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
          />
          <input
            type="text"
            value={catFooter}
            onChange={(e) => setCatFooter(e.target.value)}
            placeholder="Footer notice (optional)"
            className="px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
          />
          <div className="md:col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#711B2B] text-white text-sm font-semibold cursor-pointer"
            >
              {editingCat ? 'Update Category' : 'Add Category'}
            </button>
            {editingCat && (
              <button
                type="button"
                onClick={() => {
                  setEditingCat(null);
                  setCatName('');
                  setCatDesc('');
                  setCatTiming('');
                  setCatFooter('');
                }}
                className="px-4 py-2 rounded-lg border border-[#711B2B]/20 text-sm cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="bg-white rounded-xl border border-[#711B2B]/12 divide-y divide-[#292323]/10">
          {categories.map((cat, idx) => (
            <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-[#292323]">{cat.name}</p>
                <p className="text-xs text-[#292323]/65">{cat.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleMoveCategory(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 rounded border border-[#711B2B]/20 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveCategory(idx, 1)}
                  disabled={idx === categories.length - 1}
                  className="p-1.5 rounded border border-[#711B2B]/20 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCat(cat);
                    setCatName(cat.name);
                    setCatDesc(cat.description);
                    setCatTiming(cat.timingNotice);
                    setCatFooter(cat.footerNotice);
                  }}
                  className="px-3 py-1.5 rounded border border-[#711B2B]/20 text-xs font-semibold text-[#711B2B] cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const filteredItems = items.filter((item) => {
    if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
    if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    const trimmedUrl = (item.imageUrl || '').trim();
    const isDup = Boolean(trimmedUrl) && photoAudit.duplicateUrls.has(trimmedUrl);
    if (photoFilter === 'missing' && trimmedUrl) return false;
    if (photoFilter === 'verified' && (!trimmedUrl || isDup)) return false;
    if (photoFilter === 'duplicate' && !isDup) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#292323]">
            Food Menu & Dish Photo Manager
          </h2>
          <p className="text-xs text-[#292323]/65 mt-0.5">
            Upload, preview, replace, or delete individual dish photographs without editing code. Each item keeps its own unique photo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncVerifiedPhotos}
            disabled={syncingPhotos}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#711B2B]/25 bg-white text-[#711B2B] text-xs font-semibold hover:bg-[#FFF5E9] disabled:opacity-50 cursor-pointer"
          >
            {syncingPhotos ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Apply Built-in Verified Photos
          </button>
          <button
            type="button"
            onClick={openNewItem}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Food Item
          </button>
        </div>
      </div>

      {/* Dish Photography Coverage & Verification Summary */}
      <div className="bg-white rounded-xl border border-[#711B2B]/15 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-xs font-semibold text-[#292323]/60 uppercase tracking-wide">
                Verified Dish Photos
              </p>
              <p className="font-mono-num text-xl font-bold text-emerald-800">
                {photoAudit.verifiedCount} / {photoAudit.total}
                <span className="text-xs font-sans font-medium text-[#292323]/60 ml-1.5">
                  ({photoAudit.coveragePercent}%)
                </span>
              </p>
            </div>
            <div className="h-8 w-px bg-[#292323]/10 hidden sm:block" />
            <div>
              <p className="text-xs font-semibold text-[#292323]/60 uppercase tracking-wide">
                Flagged for Upload
              </p>
              <p className="font-mono-num text-xl font-bold text-amber-700">
                {photoAudit.missingCount}
              </p>
            </div>
            {photoAudit.duplicateCount > 0 && (
              <>
                <div className="h-8 w-px bg-[#292323]/10 hidden sm:block" />
                <div>
                  <p className="text-xs font-semibold text-red-700 uppercase tracking-wide">
                    Duplicate Photos
                  </p>
                  <p className="font-mono-num text-xl font-bold text-red-700">
                    {photoAudit.duplicateCount}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="inline-flex rounded-lg bg-[#FFF5E9] p-1 border border-[#711B2B]/15">
            <button
              type="button"
              onClick={() => setActiveView('table')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'table'
                  ? 'bg-[#711B2B] text-white'
                  : 'text-[#292323]/75 hover:text-[#711B2B]'
              }`}
            >
              Menu Table
            </button>
            <button
              type="button"
              onClick={() => setActiveView('checklist')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'checklist'
                  ? 'bg-[#711B2B] text-white'
                  : 'text-[#292323]/75 hover:text-[#711B2B]'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Image Verification Checklist
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 rounded-full bg-[#FFF5E9] overflow-hidden border border-[#711B2B]/10">
          <div
            className="h-full bg-emerald-700 transition-all duration-500"
            style={{ width: `${photoAudit.coveragePercent}%` }}
          />
        </div>

        {/* Per-category coverage strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {photoAudit.byCategory.map(({ category, total, verified, missing }) => (
            <button
              key={category.id}
              type="button"
              onClick={() => {
                setCategoryFilter(category.id);
                setPhotoFilter(missing > 0 ? 'missing' : 'all');
              }}
              className="text-left rounded-lg border border-[#711B2B]/12 bg-[#FFF5E9]/45 hover:bg-[#FFF5E9] px-3 py-2 transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-semibold text-[#711B2B] truncate">{category.name}</p>
              <p className="text-xs text-[#292323]/80 mt-0.5 font-mono-num">
                {verified}/{total} verified
                {missing > 0 && (
                  <span className="text-amber-700 font-sans ml-1">· {missing} pending</span>
                )}
              </p>
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-900">
          {msg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {(creatingItem || editingItem) && (
        <form
          onSubmit={handleSaveItem}
          className="bg-white rounded-xl border border-[#711B2B]/20 p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-bold text-[#711B2B]">
              {editingItem ? `Edit: ${editingItem.name}` : 'Add New Food Item'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setCreatingItem(false);
              }}
              className="p-1.5 rounded-lg text-[#292323]/60 hover:bg-[#FFF5E9] cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Category *</label>
              <select
                value={formCategoryId}
                onChange={(e) => setFormCategoryId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Dish Name *</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Base Price (₹) *</label>
              <input
                type="number"
                required
                min={1}
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Dish Photograph URL (or upload directly)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="Upload a dish photo or paste verified image path"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#711B2B]/20 text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#711B2B]/25 bg-[#FFF5E9] text-xs font-semibold text-[#711B2B] hover:bg-[#711B2B] hover:text-white transition-colors cursor-pointer">
                    {formUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {formImageUrl ? 'Replace Photo' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFormImageUpload}
                      disabled={formUploading}
                      className="hidden"
                    />
                  </label>
                  {formImageUrl && (
                    <button
                      type="button"
                      onClick={() => setFormImageUrl('')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Live 4:3 Photograph Preview Card */}
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold mb-1.5">Live Card Preview (4:3)</p>
              <div className="w-full max-w-[280px] aspect-[4/3] rounded-xl overflow-hidden border border-[#711B2B]/15 bg-[#FFF5E9]/70 flex items-center justify-center">
                {formImageUrl ? (
                  <img
                    src={formImageUrl}
                    alt={formName || 'Dish preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center px-4">
                    <Camera className="w-6 h-6 text-amber-700/70 mx-auto mb-1.5" />
                    <p className="text-xs font-semibold text-amber-800">Flagged for Photo Upload</p>
                    <p className="text-[11px] text-[#292323]/60 mt-0.5">
                      Upload a matching 4:3 photograph of this dish
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm">
            <select
              value={formVegType}
              onChange={(e) => setFormVegType(e.target.value as 'veg' | 'egg' | 'non_veg')}
              className="px-3 py-1.5 rounded-lg border border-[#711B2B]/20 text-xs bg-white"
            >
              <option value="veg">Veg</option>
              <option value="egg">Egg</option>
              <option value="non_veg">Non-Veg</option>
            </select>
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={formAvailable}
                onChange={(e) => setFormAvailable(e.target.checked)}
              />
              Available
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={formPopular}
                onChange={(e) => setFormPopular(e.target.checked)}
              />
              Popular Dish
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={formBestSeller}
                onChange={(e) => setFormBestSeller(e.target.checked)}
              />
              Best Seller
            </label>
          </div>

          {/* Options Editor (Portion / Taste / Choice) */}
          <div className="pt-2 border-t border-[#292323]/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#292323]">
                Portion / Sweet-Salted / Choice Options
              </span>
              <button
                type="button"
                onClick={() =>
                  setFormOptions((prev) => [
                    ...prev,
                    { optionGroup: 'Portion', label: '', price: Number(formPrice) || 40 },
                  ])
                }
                className="text-xs font-semibold text-[#711B2B] hover:underline cursor-pointer"
              >
                + Add Option
              </button>
            </div>
            {formOptions.map((opt, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  value={opt.optionGroup}
                  onChange={(e) =>
                    setFormOptions((prev) =>
                      prev.map((o, i) => (i === idx ? { ...o, optionGroup: e.target.value } : o)),
                    )
                  }
                  placeholder="Group (e.g. Taste)"
                  className="col-span-4 px-2.5 py-1.5 rounded border border-[#711B2B]/20 text-xs"
                />
                <input
                  type="text"
                  value={opt.label}
                  onChange={(e) =>
                    setFormOptions((prev) =>
                      prev.map((o, i) => (i === idx ? { ...o, label: e.target.value } : o)),
                    )
                  }
                  placeholder="Label (e.g. Sweet)"
                  className="col-span-4 px-2.5 py-1.5 rounded border border-[#711B2B]/20 text-xs"
                />
                <input
                  type="number"
                  value={opt.price}
                  onChange={(e) =>
                    setFormOptions((prev) =>
                      prev.map((o, i) =>
                        i === idx ? { ...o, price: Number(e.target.value) || 0 } : o,
                      ),
                    )
                  }
                  className="col-span-3 px-2.5 py-1.5 rounded border border-[#711B2B]/20 text-xs font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => setFormOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-red-700 text-xs cursor-pointer"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || formUploading}
              className="px-5 py-2 rounded-lg bg-[#711B2B] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Food Item'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setCreatingItem(false);
              }}
              className="px-4 py-2 rounded-lg border border-[#711B2B]/20 text-sm cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-[#711B2B]/12 p-4 flex flex-col md:flex-row gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search menu items..."
          className="flex-1 px-3.5 py-2 rounded-lg border border-[#711B2B]/20 text-sm"
        />
        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
          }
          className="px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm bg-white"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={photoFilter}
          onChange={(e) =>
            setPhotoFilter(e.target.value as 'all' | 'missing' | 'verified' | 'duplicate')
          }
          className="px-3 py-2 rounded-lg border border-[#711B2B]/20 text-sm bg-white"
        >
          <option value="all">All Photo Statuses</option>
          <option value="missing">Flagged for Upload ({photoAudit.missingCount})</option>
          <option value="verified">Verified Photos ({photoAudit.verifiedCount})</option>
          {photoAudit.duplicateCount > 0 && (
            <option value="duplicate">Duplicate Photos ({photoAudit.duplicateCount})</option>
          )}
        </select>
      </div>

      {activeView === 'checklist' ? (
        /* Category-Grouped Final Image Verification Checklist */
        <div className="space-y-6">
          {photoAudit.byCategory
            .filter(({ category }) => categoryFilter === 'all' || category.id === categoryFilter)
            .map(({ category, total, verified, items: catItems }) => {
              const visibleCatItems = catItems.filter((item) => {
                if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) {
                  return false;
                }
                const trimmedUrl = (item.imageUrl || '').trim();
                const isDup = Boolean(trimmedUrl) && photoAudit.duplicateUrls.has(trimmedUrl);
                if (photoFilter === 'missing' && trimmedUrl) return false;
                if (photoFilter === 'verified' && (!trimmedUrl || isDup)) return false;
                if (photoFilter === 'duplicate' && !isDup) return false;
                return true;
              });

              if (visibleCatItems.length === 0) return null;

              return (
                <div
                  key={category.id}
                  className="bg-white rounded-xl border border-[#711B2B]/12 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#FFF5E9]/70 border-b border-[#711B2B]/12 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#711B2B]">
                      {category.name}
                    </h3>
                    <span className="text-xs font-mono-num font-semibold text-[#292323]/75">
                      {verified} / {total} Verified
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 p-4">
                    {visibleCatItems.map((item) => {
                      const trimmedUrl = (item.imageUrl || '').trim();
                      const isDup = Boolean(trimmedUrl) && photoAudit.duplicateUrls.has(trimmedUrl);
                      const isBusy = busyItemId === item.id;

                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[#711B2B]/12 p-3 flex items-center gap-3 bg-[#FFFDFB]"
                        >
                          {trimmedUrl ? (
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              className="w-20 aspect-[4/3] rounded-lg overflow-hidden border border-[#711B2B]/15 shrink-0 relative group cursor-pointer"
                              title={`Preview ${item.name}`}
                            >
                              <img
                                src={trimmedUrl}
                                alt={item.name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                            </button>
                          ) : (
                            <div className="w-20 aspect-[4/3] rounded-lg border border-dashed border-amber-400 bg-amber-50/70 flex flex-col items-center justify-center shrink-0 text-amber-800">
                              <ImageOff className="w-4 h-4" />
                              <span className="text-[9px] font-semibold mt-0.5">Missing</span>
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-xs text-[#292323] truncate">
                              {item.name}
                            </p>
                            <div className="mt-1 flex items-center gap-1.5">
                              {isDup ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  Duplicate photo
                                </span>
                              ) : trimmedUrl ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  Verified photo
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                                  <Camera className="w-3 h-3 shrink-0" />
                                  Flagged for upload
                                </span>
                              )}
                            </div>

                            <div className="mt-2 flex items-center gap-2">
                              <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#711B2B]/25 bg-[#FFF5E9] text-[11px] font-semibold text-[#711B2B] hover:bg-[#711B2B] hover:text-white transition-colors cursor-pointer">
                                {isBusy ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : trimmedUrl ? (
                                  <RefreshCw className="w-3 h-3" />
                                ) : (
                                  <Upload className="w-3 h-3" />
                                )}
                                {trimmedUrl ? 'Replace' : 'Upload'}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  disabled={isBusy}
                                  onChange={(e) => handleDirectRowPhotoUpload(item, e)}
                                  className="hidden"
                                />
                              </label>
                              {trimmedUrl && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewItem(item)}
                                    className="p-1 rounded border border-[#292323]/15 text-[#292323]/70 hover:text-[#711B2B] cursor-pointer"
                                    title="Preview full photo"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDirectRowPhotoDelete(item)}
                                    className="p-1 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                                    title="Delete dish photo"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        /* Items Table with Direct Photo Management */
        <div className="bg-white rounded-xl border border-[#711B2B]/12 overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm min-w-[920px]">
            <thead className="border-b border-[#292323]/10 text-xs text-[#292323]/65 bg-[#FFF5E9]/45">
              <tr>
                <th className="py-3 px-3 w-[230px]">Dish Photo</th>
                <th className="py-3 px-3">Dish Name</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Price</th>
                <th className="py-3 px-3">Available</th>
                <th className="py-3 px-3">Popular</th>
                <th className="py-3 px-3">Best Seller</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292323]/8">
              {filteredItems.map((item) => {
                const cat = categories.find((c) => c.id === item.categoryId);
                const trimmedUrl = (item.imageUrl || '').trim();
                const isDup = Boolean(trimmedUrl) && photoAudit.duplicateUrls.has(trimmedUrl);
                const isBusy = busyItemId === item.id;

                return (
                  <tr key={item.id} className="hover:bg-[#FFF5E9]/30">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        {trimmedUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            className="w-16 aspect-[4/3] rounded-lg overflow-hidden border border-[#711B2B]/15 shrink-0 cursor-pointer"
                            title="Preview full dish photo"
                          >
                            <img
                              src={trimmedUrl}
                              alt={item.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <div className="w-16 aspect-[4/3] rounded-lg border border-dashed border-amber-400 bg-amber-50/75 flex items-center justify-center shrink-0 text-amber-800">
                            <Camera className="w-4 h-4" />
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="text-[11px] font-semibold">
                            {isDup ? (
                              <span className="text-red-700">Duplicate</span>
                            ) : trimmedUrl ? (
                              <span className="text-emerald-700">Verified</span>
                            ) : (
                              <span className="text-amber-700">Needs Photo</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#711B2B]/25 bg-[#FFF5E9] text-[11px] font-semibold text-[#711B2B] hover:bg-[#711B2B] hover:text-white transition-colors cursor-pointer">
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Upload className="w-3 h-3" />
                              )}
                              {trimmedUrl ? 'Replace' : 'Upload'}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                disabled={isBusy}
                                onChange={(e) => handleDirectRowPhotoUpload(item, e)}
                                className="hidden"
                              />
                            </label>
                            {trimmedUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setPreviewItem(item)}
                                  className="p-1 rounded border border-[#292323]/15 text-[#292323]/70 hover:text-[#711B2B] cursor-pointer"
                                  title="Preview photo"
                                >
                                  <Eye className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDirectRowPhotoDelete(item)}
                                  className="p-1 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                                  title="Delete photo"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#292323]">{item.name}</div>
                      {item.options.length > 0 && (
                        <div className="text-[11px] text-[#292323]/60">
                          Options: {item.options.map((o) => o.label).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#292323]/75">{cat?.name}</td>
                    <td className="py-2.5 px-3 font-mono-num font-semibold">₹{item.price}</td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleQuickToggle(item, 'isAvailable')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                          item.isAvailable
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-red-50 text-red-800 border border-red-200'
                        }`}
                      >
                        {item.isAvailable ? 'In Stock' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={item.isPopular}
                        onChange={() => handleQuickToggle(item, 'isPopular')}
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={item.isBestSeller}
                        onChange={() => handleQuickToggle(item, 'isBestSeller')}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#711B2B] hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Full-Size Photograph Preview Modal */}
      {previewItem && previewItem.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-[#711B2B]/20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#292323]/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-[#292323] truncate">
                  {previewItem.name}
                </p>
                <p className="text-xs text-[#292323]/60">
                  Item ID #{previewItem.id} · 4:3 Menu Card Preview
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg text-[#292323]/60 hover:bg-[#FFF5E9] cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-[4/3] w-full bg-[#F5E8D8] overflow-hidden">
              <img
                src={previewItem.imageUrl}
                alt={previewItem.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="px-5 py-3.5 bg-[#FFF5E9]/50 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#711B2B] text-white text-xs font-semibold hover:bg-[#4B101C] cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" />
                Replace Photograph
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleDirectRowPhotoUpload(previewItem, e)}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => handleDirectRowPhotoDelete(previewItem)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Photograph
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
