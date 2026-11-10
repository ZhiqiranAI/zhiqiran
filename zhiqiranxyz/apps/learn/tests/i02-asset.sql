WITH object AS (
 INSERT INTO public.learn_storage_objects
 VALUES ($1,'course','sample-inquiry',$2,$3,'ready') RETURNING object_key
)
INSERT INTO public.learn_assets(id,subject_id,object_key,current_sha256,mime,classification)
 SELECT 'publish-input','sample-inquiry',object_key,$2,'text/plain','learner' FROM object;
