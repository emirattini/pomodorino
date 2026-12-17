//! Fixed example tasks, so the watch side can be tried without any account.

use super::TaskProvider;
use crate::error::ProviderError;
use crate::model::{Session, Task};

pub struct Demo;

// (id, title, estimate in minutes, project, repeats every day)
const TASKS: [(&str, &str, Option<u32>, &str, bool); 4] = [
    ("demo_1", "Write the Q4 report", Some(50), "Work", false),
    ("demo_2", "Review pull requests", Some(25), "Work", false),
    ("demo_3", "Study Rust", Some(75), "Learning", true),
    ("demo_4", "Plan tomorrow", None, "Personal", false),
];

impl TaskProvider for Demo {
    fn name(&self) -> &'static str {
        "demo"
    }

    async fn list_today(&self) -> Result<Vec<Task>, ProviderError> {
        let tasks = TASKS
            .iter()
            .map(|&(id, title, estimate_min, project, recurring)| Task {
                id: id.to_string(),
                title: title.to_string(),
                estimate_min,
                spent_min: None,
                project: Some(project.to_string()),
                recurring,
            })
            .collect();
        Ok(tasks)
    }

    async fn log_session(
        &self,
        task_id: &str,
        _session: &Session,
    ) -> Result<Option<u32>, ProviderError> {
        if TASKS.iter().any(|(id, ..)| *id == task_id) {
            Ok(None) // the server keeps the total in its `spent` table
        } else {
            Err(ProviderError::NotFound)
        }
    }

    async fn complete(&self, _task_id: &str) -> Result<(), ProviderError> {
        Ok(())
    }
}
