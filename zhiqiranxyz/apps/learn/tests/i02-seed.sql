INSERT INTO public.learn_trial_test_accounts
 VALUES ('u1','2099-01-01',false),('u2','2099-01-01',false),('teacher','2099-01-01',false);
INSERT INTO public.learn_people_admins VALUES ('manager','sample-inquiry','2099-01-01',false);
INSERT INTO public.learn_offerings VALUES ('publish-offline','sample-inquiry','offline_cohort');
INSERT INTO public.learn_classes(id,subject_id,offering_id,access_until)
 VALUES ('publish-class','sample-inquiry','publish-offline','2099-01-01'),
        ('publish-class-b','sample-inquiry','publish-offline','2099-01-01');
INSERT INTO public.learn_memberships(class_id,user_id,access_until)
 VALUES ('publish-class','u1','2099-01-01'),('publish-class-b','u2','2099-01-01');
INSERT INTO public.learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until)
 VALUES ('publish-e1','u1','sample-inquiry','publish-offline','offline_cohort','publish-class','2099-01-01'),
        ('publish-e2','u2','sample-inquiry','publish-offline','offline_cohort','publish-class-b','2099-01-01');
INSERT INTO public.learn_class_teachers
 VALUES ('publish-class','teacher','2099-01-01',false),('publish-class-b','teacher','2099-01-01',false);
INSERT INTO public.learn_subject_grants VALUES ('teacher','sample-inquiry','teacher','read',false,'2099-01-01');
INSERT INTO public.learn_publish_grants
 SELECT 'reviewer','sample-inquiry',cap,'2099-01-01',false
 FROM unnest(ARRAY['content_review','safety_review','artifact_review']) cap;
INSERT INTO public.learn_publish_grants VALUES ('publisher','sample-inquiry','publish','2099-01-01',false);
