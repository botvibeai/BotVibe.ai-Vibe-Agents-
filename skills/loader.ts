import fs from 'fs';
import path from 'path';

export class SkillLoader {
  private registry: any;

  constructor(registryPath: string = './registry.json') {
    const raw = fs.readFileSync(path.resolve(__dirname, registryPath), 'utf-8');
    this.registry = JSON.parse(raw);
  }

  public getSkill(id: string) {
    const skillMeta = this.registry.skills.find((s: any) => s.id === id);
    if (!skillMeta) throw new Error(`Skill ${id} not found.`);
    const rawSkill = fs.readFileSync(path.resolve(__dirname, skillMeta.path), 'utf-8');
    return JSON.parse(rawSkill);
  }

  public getSchema(id: string) {
    const schemaMeta = this.registry.schemas.find((s: any) => s.id === id);
    if (!schemaMeta) throw new Error(`Schema ${id} not found.`);
    const rawSchema = fs.readFileSync(path.resolve(__dirname, schemaMeta.path), 'utf-8');
    return JSON.parse(rawSchema);
  }
}
