import assert from 'node:assert/strict';
import test from 'node:test';

import {
  facts,
  profile,
  projects,
  skillGroups,
  stats,
} from '../js/content.js';
import { sanitizeUrl } from '../js/render.js';

test('profile has the fields the page depends on', () => {
  assert.equal(typeof profile.name, 'string');
  assert.ok(profile.name.length > 0);
  assert.match(profile.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  assert.ok(profile.socials.length >= 2);
});

test('stats are non-empty and labelled', () => {
  assert.ok(stats.length >= 3);
  for (const stat of stats) {
    assert.ok(stat.value);
    assert.ok(stat.label);
  }
});

test('skill groups are unique and every level is in range', () => {
  assert.equal(skillGroups.length, 3);
  assert.equal(new Set(skillGroups.map((group) => group.id)).size, skillGroups.length);

  for (const group of skillGroups) {
    assert.ok(group.title);
    assert.ok(group.description);
    assert.ok(group.skills.length >= 4);
    for (const skill of group.skills) {
      assert.ok(skill.name);
      assert.ok(Number.isInteger(skill.level));
      assert.ok(skill.level >= 1 && skill.level <= 5, `${skill.name} level out of range`);
    }
  }
});

test('projects are unique, featured and linked safely', () => {
  assert.ok(projects.length >= 3);
  assert.equal(new Set(projects.map((project) => project.id)).size, projects.length);
  assert.ok(projects.some((project) => project.featured));

  for (const project of projects) {
    assert.ok(project.title);
    assert.ok(project.description);
    assert.ok(project.year);
    assert.ok(project.role);
    assert.ok(Array.isArray(project.tags) && project.tags.length > 0);

    const urls = Object.values(project.links ?? {});
    assert.ok(urls.length > 0, `${project.id} needs at least one link`);
    for (const url of urls) {
      assert.ok(sanitizeUrl(url), `${project.id} has an unsafe or empty link`);
    }
  }
});

test('social links resolve and include the profile email', () => {
  const email = profile.socials.find((social) => social.id === 'email');
  assert.ok(email);
  assert.equal(email.url, `mailto:${profile.email}`);
  for (const social of profile.socials) {
    assert.ok(sanitizeUrl(social.url), `${social.id} has an unsafe URL`);
    assert.ok(social.label);
  }
});

test('facts are complete', () => {
  assert.ok(facts.length >= 3);
  for (const fact of facts) {
    assert.ok(fact.label);
    assert.ok(fact.value);
    assert.ok(fact.icon);
  }
});
