-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — Initial seed data
-- The university below is editable initial data; manage it from the database
-- or the admin dashboard. Admins can add more universities/faculties later.
-- ---------------------------------------------------------------------------

insert into public.universities (slug, name_ar, name_en, city, is_active)
values
  ('helwan-university', 'جامعة حلوان', 'Helwan University', 'Cairo', true)
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    city = excluded.city,
    is_active = excluded.is_active;

insert into public.faculties (university_id, slug, name_ar, name_en)
select u.id, f.slug, f.name_ar, f.name_en
from public.universities u
cross join (
  values
    ('faculty-of-fine-arts', 'كلية الفنون الجميلة', 'Faculty of Fine Arts'),
    ('faculty-of-applied-arts', 'كلية الفنون التطبيقية', 'Faculty of Applied Arts'),
    ('faculty-of-art-education', 'كلية التربية الفنية', 'Faculty of Art Education')
) as f(slug, name_ar, name_en)
where u.slug = 'helwan-university'
on conflict (university_id, slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en;

insert into public.departments (faculty_id, slug, name_ar, name_en)
select fa.id, d.slug, d.name_ar, d.name_en
from public.faculties fa
join public.universities u on u.id = fa.university_id
join (
  values
    ('faculty-of-fine-arts', 'painting', 'التصوير', 'Painting'),
    ('faculty-of-fine-arts', 'drawing', 'الرسم', 'Drawing'),
    ('faculty-of-fine-arts', 'sculpture', 'النحت', 'Sculpture'),
    ('faculty-of-fine-arts', 'graphic', 'طباعة', 'Graphic / Printmaking'),
    ('faculty-of-fine-arts', 'interior-architecture', 'العمارة الداخلية', 'Interior Architecture'),
    ('faculty-of-fine-arts', 'ceramics', 'الخزف', 'Ceramics'),
    ('faculty-of-fine-arts', 'photography', 'التصوير الفوتوغرافي', 'Photography'),
    ('faculty-of-fine-arts', 'animation', 'الرسوم المتحركة', 'Animation'),
    ('faculty-of-fine-arts', 'art-history', 'تاريخ الفن', 'Art History'),

    ('faculty-of-applied-arts', 'industrial-design', 'التصميم الصناعي', 'Industrial Design'),
    ('faculty-of-applied-arts', 'interior-design', 'التصميم الداخلي', 'Interior Design'),
    ('faculty-of-applied-arts', 'furniture-design', 'تصميم الأثاث', 'Furniture Design'),
    ('faculty-of-applied-arts', 'graphic-advertising', 'الإعلان', 'Graphic & Advertising'),
    ('faculty-of-applied-arts', 'textile-design', 'تصميم المنسوجات', 'Textile Design'),
    ('faculty-of-applied-arts', 'ceramics-glass', 'الخزف والزجاج', 'Ceramics & Glass'),
    ('faculty-of-applied-arts', 'metal-design', 'تشكيل المعادن', 'Metal Design'),
    ('faculty-of-applied-arts', 'photography-cinema-tv', 'التصوير السينمائي والتليفزيون', 'Photography, Cinema & TV'),

    ('faculty-of-art-education', 'art-education', 'التربية الفنية', 'Art Education'),
    ('faculty-of-art-education', 'art-criticism', 'النقد الفني', 'Art Criticism'),
    ('faculty-of-art-education', 'design-education', 'التصميم', 'Design')
) as d(faculty_slug, slug, name_ar, name_en)
  on d.faculty_slug = fa.slug
where u.slug = 'helwan-university'
on conflict (faculty_id, slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en;
