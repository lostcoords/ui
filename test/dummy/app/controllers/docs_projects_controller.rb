# The server behind the live validation and unsaved-changes examples. DocsProject saves nowhere, so
# valid? stands in for save. Its answer is the form alone: the kit morphs fields from it, and the
# Ruby tests run before the docs' stylesheet is built.
class DocsProjectsController < ApplicationController
  layout false

  def create
    @project = DocsProject.new(params.expect(docs_project: [ :name, :email, :public, :owner_id, tags: [] ]))
    return render :new, status: :unprocessable_content if lc_validating?(@project) || !@project.valid?

    redirect_to root_path, status: :see_other
  end
end
