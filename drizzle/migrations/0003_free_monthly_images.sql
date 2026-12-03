-- Give the FREE plan a small monthly image-edit allowance.
UPDATE public.plans
SET monthly_images = 15
WHERE slug = 'free';
