import { useRef, useState } from 'react';
import { adminApi } from '../api/adminApi';
import { useLanguage } from '../context/LanguageContext';
import { getTourismImage, handleImageFallback } from '../utils/media';

export default function ImageUploadField({
  id,
  label,
  value,
  onChange,
  placeholder = 'https://images.unsplash.com/... or /uploads/...',
}) {
  const { t } = useLanguage();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const data = await adminApi.uploadImage(file);
      onChange(data.url);
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          id={id}
          className="form-control"
          style={{ flex: '1 1 210px' }}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={handleFilePick}
        />
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? t('upload.uploadingBtn') : t('upload.uploadFileBtn')}
        </button>
      </div>
      {uploadError && (
        <small style={{ color: 'var(--danger)', display: 'block', marginTop: 4 }}>
          {uploadError}
        </small>
      )}
      {value && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
          <img
            src={getTourismImage(value, 0)}
            alt="Preview"
            onError={handleImageFallback(0)}
            style={{
              width: 72,
              height: 48,
              objectFit: 'cover',
              borderRadius: 6,
              border: '1px solid var(--border)',
            }}
          />
          <small style={{ color: 'var(--muted)' }}>{t('upload.previewReady')}</small>
        </div>
      )}
    </div>
  );
}
