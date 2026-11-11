INSERT INTO learn_accounts(user_id,active) VALUES('u1',true),('u2',true),('teacher',true),('manager',true),('inactive',false);
 INSERT INTO learn_subjects VALUES('s1','Course 1','v1'),('s2','Course 2','v1');
 INSERT INTO learn_offerings VALUES('online','s1','self_paced_online'),('offline','s1','offline_cohort');
 INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES('class1','s1','offline','2099-01-01'),('class2','s1','offline','2099-01-01');
 INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('class1','u1','2099-01-01'),('class2','u2','2099-01-01');
 INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES
  ('e1','u1','s1','online','self_paced_online',NULL,'2099-01-01'),('e2','u2','s1','online','self_paced_online',NULL,'2099-01-01'),('ec1','u1','s1','offline','offline_cohort','class1','2099-01-01'),('ec2','u2','s1','offline','offline_cohort','class2','2099-01-01');
 INSERT INTO learn_subject_grants(user_id,subject_id,surface,capability,expires_at) VALUES('teacher','s1','teacher','read','2099-01-01'),('manager','s1','management','preview','2099-01-01');
 INSERT INTO learn_lessons VALUES('lesson','s1');
 INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('session1','class1','s1','offline','lesson',true),('session2','class2','s1','offline','lesson',true);
 INSERT INTO learn_nodes(id,subject_id,hidden) VALUES('node','s1',false);
 INSERT INTO learn_content_items(id,subject_id,classification,body,body_digest,site_state) VALUES
  ('student','s1','learner','student body','v1','published'),('handout','s1','teacher','teacher secret','t1','published'),
  ('stage','s1','learner','stage answer','v1','published'),('prerequisite','s1','learner','advanced','v1','published');
 INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce) VALUES
  ('self-read','s1','student','node','lesson','learner_delivery','online','self_paced_online','learner','read','self_paced_prerequisite','c1','r1'),
  ('cohort-read','s1','student','node','lesson','learner_delivery','offline','offline_cohort','learner','read','inherit_lesson','c1','r1'),
  ('stage-read','s1','stage','node','lesson','learner_delivery','offline','offline_cohort','learner','read','manual_stage','c1','r1'),
  ('advanced','s1','prerequisite','node','lesson','learner_delivery','online','self_paced_online','learner','read','self_paced_prerequisite','c1','r1');
 INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,access_scope,audience,purpose,release_mode,condition_digest,release_nonce) VALUES
  ('teacher-read','s1','handout','node','lesson','course_role','teacher','read','course_role','c1','r1'),
  ('management-preview','s1','handout','node','lesson','course_role','management','preview','course_role','c1','r1');

UPDATE learn_access_bindings SET site_state='published';
UPDATE learn_access_bindings SET stage_key='x01' WHERE id='stage-read';
INSERT INTO learn_class_teachers VALUES('class1','teacher','2099-01-01',false),('class2','teacher','2099-01-01',false);
INSERT INTO learn_publish_grants VALUES('manager','s1','artifact_review','2099-01-01',false);
INSERT INTO learn_subject_grants VALUES('u1','s1','teacher','read',false,'2099-01-01');
