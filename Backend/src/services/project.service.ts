import { projectRepository } from "../repositories/project.repository.js";
import { CHAT_CACHE_KEY } from "../routes/chat.js";
import type { Project, InsertProject } from "@portfolio/shared";
import { CacheService } from "../lib/cache.js";
import { logger } from "../lib/logger.js";
import { aiClient } from "../lib/ai.js";

const FEATURE = "project";
const LIST_NAMESPACE = "list";
const ITEM_NAMESPACE = "item";
const TRACKED_KEYS = `${FEATURE}:tracked-keys`;
const CACHE_TTL = 3600;

export class ProjectService {
    /**
     * Retrieves all projects, using Redis cache when available.
     * @param sortBy - How to sort the results ('views' | 'default')
     * @returns Array of project objects
     */
    async getAll(sortBy: 'views' | 'default' = 'default', limit = 50, offset = 0): Promise<Project[]> {
        const key = CacheService.key(FEATURE, LIST_NAMESPACE, `${sortBy}:${limit}:${offset}`);
        const projects = await CacheService.getOrSet(key, CACHE_TTL, () => projectRepository.findAll(sortBy, limit, offset));
        
        try {
            await CacheService.track(TRACKED_KEYS, key);
        } catch (err) {
            logger.error({ err, key }, "Failed to track project list hit");
        }
        
        return projects;
    }

    /**
     * Retrieves all projects including hidden ones.
     */
    async getAllAdmin(): Promise<Project[]> {
        const key = CacheService.key(FEATURE, LIST_NAMESPACE, "admin");
        const projects = await CacheService.getOrSet(key, CACHE_TTL, () => projectRepository.findAllAdmin());

        try {
            await CacheService.track(TRACKED_KEYS, key);
        } catch (err) {
            logger.error({ err, key }, "Failed to track project admin list hit");
        }

        return projects;
    }

    /**
     * Retrieves a single project by its ID.
     * @param id - The project ID
     * @returns The matching project or null if not found
     */
    async getById(id: number): Promise<Project | null> {
        const key = CacheService.key(FEATURE, ITEM_NAMESPACE, id);
        return CacheService.getOrSet(key, CACHE_TTL, () => projectRepository.findById(id));
    }

    /**
     * Retrieves a single project by its URL slug.
     * @param slug - The URL-friendly slug identifier
     * @returns The matching project or null if not found
     */
    async getBySlug(slug: string): Promise<Project | null> {
        const key = CacheService.key(FEATURE, ITEM_NAMESPACE, slug);
        return CacheService.getOrSet(key, CACHE_TTL, () => projectRepository.findBySlug(slug));
    }

    async getPublicBySlug(slug: string): Promise<Project | null> {
        const key = CacheService.key(FEATURE, ITEM_NAMESPACE, `public:${slug}`);
        return CacheService.getOrSet(key, CACHE_TTL, () => projectRepository.findPublicBySlug(slug));
    }

    /**
     * Creates a new project and invalidates related caches.
     * @param data - The project data to create
     * @returns The newly created project
     */
    async create(data: InsertProject): Promise<Project> {
        const project = await projectRepository.create(data);
        await this.invalidateCache();
        return project;
    }

    /**
     * Updates an existing project by ID and invalidates related caches.
     * @param id - The project ID to update
     * @param data - Partial project data to apply
     * @returns The updated project
     */
    async update(id: number, data: Partial<InsertProject>): Promise<Project> {
        const previous = await projectRepository.findById(id);
        const project = await projectRepository.update(id, data);
        await this.invalidateCache([id], [previous?.slug, project.slug]);
        return project;
    }

    /**
     * Deletes a project by ID and invalidates related caches.
     * @param id - The project ID to delete
     */
    async delete(id: number): Promise<void> {
        const project = await projectRepository.findById(id);
        await projectRepository.delete(id);
        await this.invalidateCache([id], [project?.slug]);
    }

    /**
     * Deletes multiple projects by their IDs and invalidates related caches.
     * @param ids - Array of project IDs to delete
     */
    async bulkDelete(ids: number[]): Promise<void> {
        const projects = await projectRepository.findByIds(ids);
        await projectRepository.bulkDelete(ids);
        await this.invalidateCache(ids, projects.map(project => project.slug));
    }

    /**
     * Updates the status of multiple projects and invalidates related caches.
     * @param ids - Array of project IDs to update
     * @param status - The new status value to apply
     */
    async bulkUpdateStatus(ids: number[], status: Project["status"]): Promise<void> {
        const projects = await projectRepository.findByIds(ids);
        await projectRepository.bulkUpdateStatus(ids, status);
        await this.invalidateCache(ids, projects.map(project => project.slug));
    }

    /**
     * Reorders projects by the given ID sequence and invalidates related caches.
     * @param ids - Array of project IDs in the desired display order
     */
    async updateReorder(ids: number[]): Promise<void> {
        const projects = await projectRepository.findByIds(ids);
        await projectRepository.reorder(ids);
        await this.invalidateCache(ids, projects.map(project => project.slug));
    }

    private async invalidateCache(ids: number[] = [], slugs: Array<string | undefined> = []) {
        try {
            // Use tracked keys to invalidate all list variants (default, views, admin)
            await CacheService.invalidateTracked(TRACKED_KEYS);
            await CacheService.invalidate(CHAT_CACHE_KEY);
            
            await Promise.all(ids.flatMap(id => [
                CacheService.invalidate(CacheService.key(FEATURE, ITEM_NAMESPACE, id)),
            ]));
            await Promise.all(slugs.filter((slug): slug is string => Boolean(slug)).flatMap(slug => [
                CacheService.invalidate(CacheService.key(FEATURE, ITEM_NAMESPACE, slug)),
                CacheService.invalidate(CacheService.key(FEATURE, ITEM_NAMESPACE, `public:${slug}`)),
            ]));
        } catch (err) {
            logger.error({ err, ids, slugs, feature: FEATURE }, "Failed to invalidate cache");
        }
    }



    /**
     * Increments the view count for a project.
     * @param id - The project ID to increment views for
     */
    async incrementViewCount(id: number): Promise<void> {
        await projectRepository.incrementViewCount(id);
    }

    /**
     * Generates an AI summary for a project.
     * @param id - The project ID to generate summary for
     * @returns The generated summary
     */
    async generateSummary(id: number): Promise<string> {
        const project = await this.getById(id);
        if (!project) {
            throw new Error("Project not found");
        }

        const prompt = `
            Summarize the following project in exactly two impactful sentences.
            Focus on the "what" and the "impact".
            
            Project Title: ${project.title}
            Full Description: ${project.description}
            Tech Stack: ${project.techStack.join(", ")}
            ${project.problemStatement ? `Problem Statement: ${project.problemStatement}` : ""}
            ${project.impact ? `Impact: ${project.impact}` : ""}
            
            Summary:
        `;

        const summary = await aiClient.generateContent(prompt);
        await this.update(id, { summary });
        return summary;
    }
}

export const projectService = new ProjectService();
